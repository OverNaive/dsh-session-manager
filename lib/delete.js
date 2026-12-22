/** Session deletion and attachment retention for the current JSONL desktop store. */

import { rm, unlink } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { collectAnyAttachmentRefs } from './archive.js'
import { SessionManagerError, errorMessage } from './errors.js'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import { drainLiveSubagents, releaseLiveRoot, assertNotLive } from './live-agent.js'

const sleep = ms => new Promise(resolvePromise => setTimeout(resolvePromise, ms))

function unique(ids) {
  return [...new Set(ids.map(String))]
}

/** @param {import('@deepseek-ai/cordis').Context} ctx */
export async function sessionActivity(ctx, sessionId) {
  return await ctx.waterfall(
    'workspace/session-activity',
    { sessionId },
    () => Promise.resolve([]),
  )
}

function armedGoalActivity(ctx, sessionId) {
  const agent = ctx.agents.get(sessionId)
  const goals = ctx.get('goals')
  if (agent === undefined || goals === undefined || typeof goals.get !== 'function') return undefined
  try {
    const goal = goals.get(agent)
    if (goal?.activation !== 'armed') return undefined
    const label = typeof goal.objective === 'string' ? goal.objective.slice(0, 120) : undefined
    return { kind: 'goal', items: [{ id: String(goal.id), ...(label === undefined ? {} : { label }) }] }
  } catch {
    return undefined
  }
}

async function collectActivity(ctx, sessionIds) {
  const result = new Map()
  for (const sessionId of sessionIds) {
    const list = [...await sessionActivity(ctx, sessionId)]
    const goal = armedGoalActivity(ctx, sessionId)
    if (goal !== undefined) list.push(goal)
    result.set(sessionId, list)
  }
  return result
}

function disarmGoals(ctx, sessionIds) {
  const goals = ctx.get('goals')
  if (goals === undefined || typeof goals.disarm !== 'function') return
  for (const sessionId of sessionIds) {
    const agent = ctx.agents.get(sessionId)
    if (agent === undefined) continue
    try {
      goals.disarm(agent)
    } catch (error) {
      ctx.logger.warn(`session-manager: could not disarm a goal before stopping ${sessionId}: ${errorMessage(error)}`)
    }
  }
}

async function waitForNoActivity(ctx, sessionId, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs
  let last = []
  while (Date.now() < deadline) {
    last = [...await sessionActivity(ctx, sessionId)]
    const goal = armedGoalActivity(ctx, sessionId)
    if (goal !== undefined) last.push(goal)
    if (last.length === 0) return true
    await sleep(100)
  }
  return last.length === 0
}

/**
 * Check activity and, when allowed, stop it through the same providers used by
 * workspace archival. No user-visible archive state is written.
 */
export async function stopOrReportActivity(ctx, rootIds, allIds, stopActivity, reportMode = 'single') {
  const initial = await collectActivity(ctx, allIds)
  const active = [...initial].filter(([, activity]) => activity.length > 0)
  if (active.length === 0) return
  if (stopActivity !== true) {
    if (reportMode === 'workspace') {
      throw new SessionManagerError('sessions-active', 'one or more sessions still have running work', {
        sessions: active.map(([sessionId, activity]) => ({ sessionId, activity })),
      })
    }
    throw new SessionManagerError('session-active', 'this session still has running work', {
      sessionId: rootIds[0],
      activity: active.flatMap(([, activity]) => activity),
    })
  }
  disarmGoals(ctx, allIds)
  for (const sessionId of allIds) {
    await ctx.parallel('workspace/session-stop', { sessionId })
  }
  const deadline = Date.now() + 15_000
  let remaining = active
  while (Date.now() < deadline) {
    const current = await collectActivity(ctx, allIds)
    remaining = [...current].filter(([, activity]) => activity.length > 0)
    if (remaining.length === 0) return
    await sleep(100)
  }
  if (remaining.length > 0) {
    throw new SessionManagerError('stop-timeout', 'the session did not stop its running work in time', {
      sessionId: remaining[0][0],
      sessions: remaining.map(([sessionId, activity]) => ({ sessionId, activity })),
    })
  }
}

function sessionIdOf(record) {
  return String(record.header.id)
}

/**
 * Resolve every root plus its delegated subagent descendants.
 * Ordinary forks, side conversations and rewind children are separate roots and
 * are never pulled in by deleting another conversation.
 */
export async function resolveRootTrees(ctx, rootIds, { allowMissing = false } = {}) {
  const records = await ctx.sessionQuery.listSessions()
  const byId = new Map(records.map(record => [sessionIdOf(record), record]))
  const children = new Map()
  for (const record of records) {
    const parent = record.header.parentSession
    if (record.header.origin !== 'subagent' || parent === undefined) continue
    const list = children.get(String(parent)) ?? []
    list.push(record)
    children.set(String(parent), list)
  }
  const roots = []
  for (const id of unique(rootIds)) {
    if (byId.has(id) || ctx.agents.get(id) !== undefined || ctx.sessions.get(id) !== undefined) {
      roots.push(id)
    } else if (!allowMissing) {
      throw new SessionManagerError('session-not-found', 'the session no longer exists', { sessionId: id })
    }
  }
  const all = new Set()
  const visit = (id) => {
    if (all.has(id)) return
    all.add(id)
    for (const child of children.get(id) ?? []) visit(sessionIdOf(child))
  }
  for (const id of roots) visit(id)
  return { roots, allIds: [...all] }
}

function sessionStorageRoot(ctx) {
  const persistence = ctx.sessionPersistence
  if (typeof persistence?.root === 'string' && persistence.root.length > 0) return resolve(persistence.root)
  return join(resolveDshHome(), 'sessions')
}

function insideDirectory(parent, child) {
  const p = resolve(parent)
  const c = resolve(child)
  return c === p || c.startsWith(`${p}${sep}`)
}

async function removeProjectionCache(ctx, sessionIds) {
  const warnings = []
  const domain = ctx.get('storageDomain')?.get('session_projcache')
  const table = domain?.table('sessions')
  const cache = ctx.get('sessionProjectionCache')
  for (const id of sessionIds) {
    try {
      if (table !== undefined && typeof table.delete === 'function') {
        await table.delete(id)
      } else if (cache?.table !== undefined && typeof cache.table.delete === 'function') {
        await cache.table.delete(id)
      } else {
        await rm(join(resolveDshHome(), 'storages', 'session_projcache', 'sessions', `${id}.json`), { force: true })
      }
    } catch (error) {
      warnings.push(`projection cache for ${id}: ${errorMessage(error)}`)
    }
  }
  return warnings
}

async function clearWorkspaceAccounting(ctx, sessionIds) {
  const warnings = []
  const registry = ctx.workspaceRegistry
  const deleting = new Set(sessionIds)
  for (const workspace of registry.list()) {
    for (const id of workspace.sessionIds) {
      if (!deleting.has(String(id))) continue
      try {
        await workspace.detachSession(id)
      } catch (error) {
        warnings.push(`workspace membership for ${id}: ${errorMessage(error)}`)
      }
    }
  }
  for (const id of sessionIds) {
    try {
      await registry.unarchiveSession(id)
    } catch (error) {
      warnings.push(`archive state for ${id}: ${errorMessage(error)}`)
    }
    try {
      await registry.unpinSession(id)
    } catch (error) {
      warnings.push(`pin state for ${id}: ${errorMessage(error)}`)
    }
  }
  return warnings
}

/**
 * Remove Automation tasks whose target is one of the deleted sessions. Active
 * tasks were normally removed by workspace/session-stop; paused and ended rows
 * are cleaned here as well. Tasks merely involving a deleted session but
 * targeting another session are left alone.
 */
export async function cleanupScheduleReferences(ctx, sessionIds, warnings = []) {
  const schedule = ctx.get('schedule')
  if (schedule === undefined || typeof schedule.list !== 'function' || typeof schedule.edit !== 'function') return 0
  const deleting = new Set(sessionIds.map(String))
  const candidates = []
  let offset = 0
  try {
    for (let page = 0; page < 100; page += 1) {
      const result = await schedule.list({ limit: 500, offset })
      const items = Array.isArray(result?.items) ? result.items : []
      for (const item of items) {
        const target = item?.target
        const targetId = target?.kind === 'session' || target?.kind === 'new_once' ? target.sessionId : undefined
        if (targetId !== undefined && deleting.has(String(targetId))) {
          candidates.push({ id: item.id, expectedUpdatedAt: item.updatedAt ?? null })
        }
      }
      offset += items.length
      const total = typeof result?.total === 'number' ? result.total : undefined
      if (items.length === 0 || (total !== undefined && offset >= total) || items.length < 500) break
    }
  } catch (error) {
    warnings.push(`schedule cleanup skipped: cannot list automation tasks (${errorMessage(error)})`)
    return 0
  }
  let removed = 0
  for (const candidate of candidates) {
    try {
      const result = await schedule.edit({
        id: candidate.id,
        action: 'delete',
        expectedUpdatedAt: candidate.expectedUpdatedAt,
      })
      if (result?.deleted === true) removed += 1
      else if (result?.code === 'schedule_conflict') {
        warnings.push(`automation task ${String(candidate.id)} changed during cleanup and was left in place`)
      } else if (result?.code !== 'schedule_not_found') {
        warnings.push(`automation task ${String(candidate.id)} was not deleted (${String(result?.code ?? 'unknown')})`)
      }
    } catch (error) {
      warnings.push(`automation task ${String(candidate.id)} was not deleted: ${errorMessage(error)}`)
    }
  }
  return removed
}

function attachmentRoot(ctx) {
  const store = ctx.get('attachments')
  // Only the local content-addressed store is safe for out-of-band cleanup.
  // Other attachment providers are left untouched.
  return typeof store?.root === 'string' && resolve(store.root) !== resolve('/') ? store.root : undefined
}

/** Best-effort garbage collection of attachment objects exclusive to the deleted logs. */
export async function cleanAttachments(ctx, deletedLogs, warnings) {
  const imageIds = new Set()
  const filesByName = new Map()
  const digests = new Set()
  for (const events of deletedLogs.values()) {
    const refs = collectAnyAttachmentRefs(events)
    for (const id of refs.images.keys()) imageIds.add(id)
    for (const [key, ref] of refs.files) {
      filesByName.set(key, ref)
      digests.add(String(ref.attachmentId).replace(/^sha256:/u, ''))
    }
  }
  if (imageIds.size === 0 && filesByName.size === 0) return { removed: 0, skipped: false }

  let remaining
  try {
    const records = await ctx.sessionQuery.listSessions()
    const deleted = new Set([...deletedLogs.keys()])
    remaining = records.filter(record => !deleted.has(sessionIdOf(record)))
  } catch (error) {
    warnings.push(`attachment cleanup skipped: cannot list remaining sessions (${errorMessage(error)})`)
    return { removed: 0, skipped: true }
  }
  const protectedImages = new Set()
  const protectedFiles = new Set()
  const protectedDigests = new Set()
  for (const record of remaining) {
    let snapshot
    try {
      snapshot = await ctx.sessionQuery.readSession(sessionIdOf(record))
    } catch (error) {
      warnings.push(`attachment cleanup skipped: cannot read remaining session ${sessionIdOf(record)} (${errorMessage(error)})`)
      return { removed: 0, skipped: true }
    }
    const refs = collectAnyAttachmentRefs(snapshot.events)
    for (const id of refs.images.keys()) protectedImages.add(id)
    for (const [key, ref] of refs.files) {
      protectedFiles.add(key)
      protectedDigests.add(String(ref.attachmentId).replace(/^sha256:/u, ''))
    }
  }

  const root = attachmentRoot(ctx)
  if (root === undefined) {
    warnings.push('attachment cleanup skipped: the mounted attachment store is not a local content-addressed store')
    return { removed: 0, skipped: true }
  }
  let removed = 0
  const remove = async (path) => {
    try {
      await unlink(path)
      removed += 1
    } catch (error) {
      if (error?.code !== 'ENOENT') warnings.push(`attachment cleanup: ${errorMessage(error)}`)
    }
  }
  for (const id of imageIds) {
    if (protectedImages.has(id)) continue
    const digest = String(id).replace(/^sha256:/u, '')
    if (!/^[a-f0-9]{64}$/u.test(digest)) continue
    await remove(join(root, 'objects', digest.slice(0, 2), digest))
  }
  for (const [key, ref] of filesByName) {
    if (protectedFiles.has(key)) continue
    const digest = String(ref.attachmentId).replace(/^sha256:/u, '')
    if (!/^[a-f0-9]{64}$/u.test(digest)) continue
    const safeName = String(ref.name).replace(/[\\/\u0000-\u001f\u007f]/gu, '_')
    const name = safeName === '.' || safeName === '..' || safeName === '' ? 'file' : safeName
    await remove(join(root, 'files', digest.slice(0, 2), digest, name))
    if (!protectedDigests.has(digest)) {
      await remove(join(root, 'file-objects', digest.slice(0, 2), digest))
    }
  }
  return { removed, skipped: false }
}

/**
 * Permanently delete roots and their delegated subagent logs.
 * Every destructive validation (activity, ownership, storage layout) runs
 * before the first file is removed.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {readonly string[]} rootIds
 * @param {{stopActivity?: boolean, allowMissing?: boolean}} [options]
 */
export async function deleteSessions(ctx, rootIds, options = {}) {
  const ids = unique(rootIds)
  if (ids.length === 0) return { deletedSessionIds: [], attachmentCleanup: { removed: 0, skipped: false }, warnings: [] }
  const { roots, allIds } = await resolveRootTrees(ctx, ids, { allowMissing: options.allowMissing === true })
  if (roots.length === 0) return { deletedSessionIds: [], attachmentCleanup: { removed: 0, skipped: false }, warnings: [] }

  await stopOrReportActivity(ctx, roots, allIds, options.stopActivity === true, options.reportMode ?? 'single')

  // Capture the deleted logs before a live runtime is closed.
  const deletedLogs = new Map()
  let attachmentGcSafe = true
  const warnings = []
  for (const id of allIds) {
    try {
      const snapshot = await ctx.sessionQuery.readSession(id)
      deletedLogs.set(id, snapshot.events)
    } catch (error) {
      attachmentGcSafe = false
      warnings.push(`attachment cleanup skipped: cannot read deleted session ${id} (${errorMessage(error)})`)
    }
  }

  for (const rootId of roots) await drainLiveSubagents(ctx, rootId)
  for (const rootId of roots) await releaseLiveRoot(ctx, rootId)
  await assertNotLive(ctx, allIds)

  // Validate every JSONL location and claim/release write ownership before deleting anything.
  const persistence = ctx.sessionPersistence
  const storageRoot = sessionStorageRoot(ctx)
  const directories = new Map()
  for (const id of allIds) {
    const stat = await persistence.stat(id)
    if (stat === undefined) continue
    if (stat.location?.kind !== 'jsonl') {
      throw new SessionManagerError('unsupported-storage', 'deleting is supported only for the JSONL session store', { sessionId: id })
    }
    const directory = dirname(resolve(stat.location.path))
    if (!insideDirectory(storageRoot, directory)) {
      throw new SessionManagerError('unsupported-storage', 'session storage path is outside the configured sessions directory', { sessionId: id })
    }
    directories.set(id, directory)
    try {
      const handle = await persistence.open(id, 'write')
      await handle.close()
    } catch (error) {
      throw new SessionManagerError('session-in-use', `cannot acquire the session store for ${id}: ${errorMessage(error)}`, { sessionId: id })
    }
  }

  const removed = []
  const failures = []
  for (const [id, directory] of directories) {
    try {
      await rm(directory, { recursive: true, force: true })
      removed.push(id)
    } catch (error) {
      failures.push({ sessionId: id, message: errorMessage(error) })
    }
  }
  if (failures.length > 0) {
    throw new SessionManagerError('delete-failed', `could not delete ${failures.length} session director${failures.length === 1 ? 'y' : 'ies'}`, {
      deletedSessionIds: removed,
      failures,
    })
  }

  warnings.push(...await removeProjectionCache(ctx, allIds))
  warnings.push(...await clearWorkspaceAccounting(ctx, allIds))
  if (options.cleanupSchedules !== false) await cleanupScheduleReferences(ctx, allIds, warnings)
  for (const id of allIds) {
    try {
      // Cold deletion has no session/disposed edge; tell the live Client list
      // and any other subscribers without waiting for their next refresh.
      ctx.emit('api-session/removed', id)
    } catch (error) {
      warnings.push(`session list notification for ${id}: ${errorMessage(error)}`)
    }
  }
  let attachmentCleanup = { removed: 0, skipped: true }
  if (attachmentGcSafe) {
    attachmentCleanup = await cleanAttachments(ctx, deletedLogs, warnings)
  }
  return {
    deletedSessionIds: roots,
    deletedTreeSessionIds: allIds,
    attachmentCleanup,
    warnings,
  }
}

/** All root sessions currently accounted by one Workspace, archived included. */
export function workspaceRootSessionIds(ctx, workspaceId) {
  const workspace = ctx.workspaceRegistry.get(workspaceId)
  if (workspace === undefined) {
    throw new SessionManagerError('workspace-not-found', 'the workspace no longer exists', { workspaceId })
  }
  return { workspace, rootIds: [...workspace.sessionIds].map(String) }
}
