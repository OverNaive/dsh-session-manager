/**
 * Single-session import: the built-in session-log ZIP is the contract.
 * Validation and conflict checks happen before attachments or session logs are
 * written; the original Session ID, title, history and subagent tree survive.
 */

import { validateSessionLog } from '@deepseek-ai/dsh-session-store'
import {
  readSessionArchive,
  rewriteLogAttachmentRefs,
} from './archive.js'
import { cleanAttachments } from './delete.js'
import { SessionManagerError, errorMessage } from './errors.js'
import {
  workspaceDirectoryAvailable,
  workspaceEnvironmentId,
  workspaceMainDirectory,
} from './workspace.js'

function titleOf(events) {
  let title
  for (const event of events) {
    if (event?.type === 'session/title' && typeof event.data?.title === 'string') title = event.data.title
  }
  return title
}

function effectiveAgentPreset(log) {
  let preset = log.header.agentPreset
  for (const event of log.events) {
    if (event?.type === 'agent-preset/selected' && typeof event.data?.agentPreset === 'string') {
      preset = event.data.agentPreset
    }
  }
  return preset
}

async function targetWorkspace(ctx, workspaceId) {
  const workspace = ctx.workspaceRegistry.get(workspaceId)
  if (workspace === undefined) {
    throw new SessionManagerError('workspace-not-found', 'the target workspace no longer exists', { workspaceId: String(workspaceId) })
  }
  if (!await workspaceDirectoryAvailable(ctx, workspace)) {
    throw new SessionManagerError('workspace-missing-dir', 'the target workspace directory is missing', { workspaceId: String(workspaceId) })
  }
  return workspace
}

async function assertPresetsAvailable(ctx, logs) {
  const presets = ctx.get('agentPresets')
  if (presets === undefined || typeof presets.list !== 'function') return
  let rows
  try {
    rows = await presets.list()
  } catch (error) {
    throw new SessionManagerError('agent-preset-unavailable', `cannot read available agent presets: ${errorMessage(error)}`)
  }
  const usable = new Set(rows.filter(row => row.broken === undefined).map(row => String(row.id)))
  const missing = new Set()
  for (const log of logs) {
    const preset = effectiveAgentPreset(log)
    if (preset !== undefined && !usable.has(String(preset))) missing.add(String(preset))
  }
  if (missing.size > 0) {
    throw new SessionManagerError(
      'agent-preset-unavailable',
      `the target DSH does not have a usable agent preset: ${[...missing].join(', ')}`,
      { presets: [...missing] },
    )
  }
}

/**
 * Check whether the archive can be written for a workspace without writing.
 * Used by transfer before it deletes the source, and by manual import.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {Uint8Array} bytes
 * @param {string} workspaceId
 * @param {{ignoreConflictIds?: Iterable<string>}} [options]
 */
export async function inspectSessionArchive(ctx, bytes, workspaceId, options = {}) {
  const workspace = await targetWorkspace(ctx, workspaceId)
  const projections = ctx.sessions.messageProjections ?? []
  const parsed = readSessionArchive(bytes, { projections })
  const ignore = new Set([...(options.ignoreConflictIds ?? [])].map(String))
  const conflicts = []
  for (const log of parsed.logs) {
    const id = String(log.header.id)
    if (ignore.has(id)) continue
    if (ctx.sessions.get(id) !== undefined
      || ctx.agents.get(id) !== undefined
      || (await ctx.sessionPersistence.stat(id)) !== undefined) {
      conflicts.push(id)
    }
  }
  if (conflicts.length > 0) {
    throw new SessionManagerError(
      'session-id-conflict',
      'the target DSH already contains one or more of these session ids',
      { sessionIds: conflicts },
    )
  }
  await assertPresetsAvailable(ctx, parsed.logs)
  return {
    workspace,
    parsed,
    title: titleOf(parsed.logs[0].events),
    rootSessionId: parsed.rootId,
    sessionIds: parsed.logs.map(log => String(log.header.id)),
    subagentCount: parsed.logs.length - 1,
    attachmentCount: parsed.images.size + parsed.files.size,
  }
}

function parentFirst(parsed) {
  const root = parsed.logs.find(log => log.isRoot)
  const children = new Map()
  for (const log of parsed.logs) {
    if (log.isRoot) continue
    const parent = String(log.header.parentSession)
    const list = children.get(parent) ?? []
    list.push(log)
    children.set(parent, list)
  }
  const ordered = []
  const visit = (log) => {
    ordered.push(log)
    for (const child of children.get(String(log.header.id)) ?? []) visit(child)
  }
  visit(root)
  if (ordered.length !== parsed.logs.length) {
    throw new SessionManagerError('invalid-archive', 'archive contains unattached subagent logs')
  }
  return ordered
}

function rewriteWorkspaceRootChanges(events, workspacePath) {
  for (const event of events) {
    if (event?.type !== 'workspace-root/change' || event.data === null || typeof event.data !== 'object') continue
    event.data = { ...event.data, cwd: workspacePath }
    delete event.data.host
  }
}

/**
 * A DSH 0.4 Session log records the saved environment it follows in
 * `environment/change`. An archive carries the environment id of the DSH it
 * was exported from; after importing into another workspace the Session must
 * follow that workspace's default environment instead.
 */
function rewriteEnvironmentChanges(events, environmentId) {
  for (const event of events) {
    if (event?.type !== 'environment/change' || event.data === null || typeof event.data !== 'object') continue
    event.data = { ...event.data, id: environmentId }
  }
}

/**
 * Re-announce an imported root with a freshly computed summary. The ordinary
 * session/created announcement can race the projection update; this gives the
 * Client an authoritative list row (with its seeded events' blank/title state)
 * without asking it to reload the whole page.
 */
async function announceImportedRoot(ctx, sessionId) {
  const controller = ctx.get('sessionController')
  if (controller === undefined || typeof controller.list !== 'function') return
  try {
    const result = await controller.list({}, new AbortController().signal)
    const summary = result?.items?.find(item => String(item.sessionId) === String(sessionId))
    if (summary !== undefined && typeof ctx.emit === 'function') ctx.emit('api-session/added', summary)
  } catch (error) {
    ctx.logger.warn(`session-manager: could not announce the imported session: ${errorMessage(error)}`)
  }
}

async function saveArchiveAttachments(ctx, parsed) {
  const attachments = ctx.get('attachments')
  if ((parsed.images.size > 0 || parsed.files.size > 0) && attachments === undefined) {
    throw new SessionManagerError('import-unavailable', 'the attachment service is not mounted')
  }
  const images = new Map()
  for (const [oldId, item] of parsed.images) {
    try {
      const next = await attachments.saveImage({
        data: item.data,
        mediaType: item.ref.mediaType,
        ...(typeof item.ref.name === 'string' && item.ref.name !== '' ? { name: item.ref.name } : {}),
      })
      images.set(oldId, next)
    } catch (error) {
      throw new SessionManagerError('invalid-attachment', `could not import image attachment ${oldId}: ${errorMessage(error)}`)
    }
  }
  const files = new Map()
  for (const [key, item] of parsed.files) {
    try {
      const next = await attachments.saveFile({ data: item.data, name: item.ref.name })
      files.set(key, next)
    } catch (error) {
      throw new SessionManagerError('invalid-attachment', `could not import file attachment ${String(item.ref.name)}: ${errorMessage(error)}`)
    }
  }
  return { images, files }
}

/**
 * After a failed import, remove newly saved attachments that no longer have a
 * remaining reference. Shared content is protected by scanning every remaining
 * session; if that scan is unsafe, cleanAttachments skips the cleanup.
 */
async function cleanupAfterFailedImport(ctx, prepared, parsed, replacedAttachments) {
  try {
    const candidates = new Map()
    for (const log of prepared) candidates.set(String(log.header.id), log.events)
    for (const log of parsed.logs) {
      const id = String(log.header.id)
      if (candidates.has(id)) continue
      const events = structuredClone(log.events)
      rewriteLogAttachmentRefs(events, replacedAttachments.images, replacedAttachments.files)
      candidates.set(id, events)
    }
    const warnings = []
    await cleanAttachments(ctx, candidates, warnings)
    for (const warning of warnings) ctx.logger.warn(`session-manager: attachment cleanup after failed import: ${warning}`)
  } catch (error) {
    ctx.logger.warn(`session-manager: attachment cleanup after failed import failed: ${errorMessage(error)}`)
  }
}

/**
 * Import one archive into a workspace using the built-in session writer.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {Uint8Array} bytes
 * @param {string} workspaceId
 */
export async function importSessionArchive(ctx, bytes, workspaceId) {
  const inspected = await inspectSessionArchive(ctx, bytes, workspaceId)
  const { parsed, workspace } = inspected
  const projections = ctx.sessions.messageProjections ?? []
  const replacedAttachments = await saveArchiveAttachments(ctx, parsed)
  const ordered = parentFirst(parsed)
  const workspacePath = workspaceMainDirectory(ctx, workspace)
  const environmentId = workspaceEnvironmentId(workspace)
  const prepared = []
  try {
    for (const log of ordered) {
      const header = { ...structuredClone(log.header), cwd: workspacePath }
      const events = structuredClone(log.events)
      rewriteWorkspaceRootChanges(events, workspacePath)
      rewriteEnvironmentChanges(events, environmentId)
      rewriteLogAttachmentRefs(events, replacedAttachments.images, replacedAttachments.files)
      validateSessionLog(header, events, log.inheritedEventCount, undefined, projections)
      prepared.push({ header, events, inheritedEventCount: log.inheritedEventCount, isRoot: log.isRoot })
    }
  } catch (error) {
    await cleanupAfterFailedImport(ctx, prepared, parsed, replacedAttachments)
    throw new SessionManagerError('invalid-session-log', `imported log validation failed after rewriting: ${errorMessage(error)}`)
  }

  const imported = []
  let failure
  for (const log of prepared) {
    let handle
    try {
      const data = await ctx.sessionData.create(log.header, {
        seed: log.events,
        ...(log.header.isSeeded === true ? { inheritedEventCount: log.inheritedEventCount } : {}),
      })
      handle = await ctx.agents.createFromData(data, { mode: 'create' })
      // The construction barrier also materializes an empty imported log.
      await ctx.sessions.flush(handle.agent.session)
      if (log.isRoot) {
        await workspace.attachSession(log.header.id)
        if (!workspace.sessionIds.includes(log.header.id)) {
          throw new SessionManagerError('import-attach-failed', 'the imported session could not be added to the workspace')
        }
        // A stale archive-set entry with this id must not hide the fresh import.
        await ctx.workspaceRegistry.unarchiveSession(log.header.id)
      }
      try {
        await ctx.get('sessionProjectionCache')?.write(handle.agent.session)
      } catch (error) {
        ctx.logger.warn(`session-manager: projection cache write failed after import: ${errorMessage(error)}`)
      }
      imported.push(String(log.header.id))
    } catch (error) {
      failure = error
      break
    } finally {
      try {
        await handle?.dispose()
      } catch (error) {
        ctx.logger.warn(`session-manager: dispose failed after import: ${errorMessage(error)}`)
      }
    }
  }
  if (failure !== undefined) {
    await cleanupAfterFailedImport(ctx, prepared, parsed, replacedAttachments)
    if (failure instanceof SessionManagerError) {
      failure.details = { ...failure.details, importedSessionIds: imported }
      throw failure
    }
    const wrapped = new SessionManagerError('import-failed', errorMessage(failure), { importedSessionIds: imported })
    wrapped.cause = failure
    throw wrapped
  }

  await announceImportedRoot(ctx, inspected.rootSessionId)

  return {
    sessionId: inspected.rootSessionId,
    workspaceId: String(workspace.id),
    title: inspected.title,
    subagentCount: inspected.subagentCount,
    attachmentCount: inspected.attachmentCount,
  }
}
