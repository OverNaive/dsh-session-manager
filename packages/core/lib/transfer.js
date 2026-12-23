/**
 * Session transfer implemented with the agreed simple sequence:
 * stop → export to a private temporary ZIP → preflight → delete old →
 * import into the target workspace with the original Session ID → verify →
 * delete the temporary ZIP. The temporary ZIP is kept when a failure happens
 * after the old session starts changing, so the snapshot is recoverable.
 */

import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import {
  flushLiveSessionLog,
  readSessionLogText,
  sessionLogExportDeps,
  streamSessionLogZip,
} from '@deepseek-ai/dsh-session-log-export'
import { dshCachePath } from '@deepseek-ai/dsh-home-paths'
import { importSessionArchive, inspectSessionArchive } from './import.js'
import { deleteSessions, resolveRootTrees, sessionActivity, stopOrReportActivity } from './delete.js'
import { SessionManagerError, errorMessage } from './errors.js'
import { readSessionArchive } from './archive.js'
import { workspaceDirectoryAvailable } from './workspace.js'

function transferDirectory() {
  return dshCachePath('session-manager', 'transfers')
}

function tempArchivePath(sessionId) {
  const safe = String(sessionId).replace(/[^A-Za-z0-9_-]/gu, '_').slice(0, 80) || 'session'
  return join(transferDirectory(), `transfer-${safe}-${randomUUID()}.zip`)
}

async function exportToFile(ctx, sessionId, archivePath) {
  const deps = sessionLogExportDeps(ctx)
  if (deps.sessionQuery === undefined || deps.sessionPersistence === undefined || deps.attachments === undefined) {
    throw new SessionManagerError('export-unavailable', 'the built-in session log export services are not mounted')
  }
  const ready = {
    sessionQuery: deps.sessionQuery,
    sessionPersistence: deps.sessionPersistence,
    attachments: deps.attachments,
    sessions: deps.sessions,
  }
  const signal = new AbortController().signal
  await flushLiveSessionLog(deps, sessionId, signal)
  const rootContent = await readSessionLogText(deps.sessionPersistence, sessionId, signal)
  if (rootContent === undefined) {
    throw new SessionManagerError('session-not-found', 'the source session no longer exists', { sessionId: String(sessionId) })
  }
  await mkdir(transferDirectory(), { recursive: true, mode: 0o700 })
  const zip = streamSessionLogZip(ready, rootContent, sessionId, true, 6, signal)
  await pipeline(Readable.fromWeb(zip), createWriteStream(archivePath, { mode: 0o600 }))
  return deps
}

async function removeArchive(path, warnings) {
  try {
    await rm(path, { force: true })
    return true
  } catch (error) {
    warnings.push(`temporary archive cleanup failed: ${errorMessage(error)}`)
    return false
  }
}

function sourceWorkspaceOf(ctx, sessionId) {
  return ctx.workspaceRegistry.list().find(workspace => workspace.sessionIds.some(id => String(id) === String(sessionId)))
}

function logSignature(events) {
  const last = events.at(-1)
  return `${events.length}:${String(last?.seq ?? '')}:${String(last?.time ?? '')}:${String(last?.type ?? '')}`
}

/**
 * The ZIP is a point-in-time snapshot. Before removing the old session, make
 * sure no subagent or event was appended since that snapshot; otherwise the
 * transfer would delete work the backup could not restore.
 */
async function assertTransferSnapshot(ctx, sessionId, archivedLogs) {
  const archived = new Map(archivedLogs.map(log => [String(log.header.id), log]))
  let tree
  try {
    tree = await resolveRootTrees(ctx, [sessionId])
  } catch (error) {
    throw new SessionManagerError(
      'transfer-changed',
      'the session changed while the transfer was being prepared; nothing was deleted, please try again',
      { sessionId, changedSessionIds: [] },
    )
  }
  const changedSessionIds = []
  for (const id of tree.allIds) if (!archived.has(id)) changedSessionIds.push(id)
  for (const id of archived.keys()) if (!tree.allIds.includes(id)) changedSessionIds.push(id)
  for (const id of tree.allIds) {
    const log = archived.get(id)
    if (log === undefined) continue
    let snapshot
    try {
      snapshot = await ctx.sessionQuery.readSession(id)
    } catch {
      changedSessionIds.push(id)
      continue
    }
    if (logSignature(snapshot.events) !== logSignature(log.events)) changedSessionIds.push(id)
  }
  if (changedSessionIds.length > 0) {
    throw new SessionManagerError(
      'transfer-changed',
      'the session changed while the transfer was being prepared; nothing was deleted, please try again',
      { sessionId, changedSessionIds: [...new Set(changedSessionIds)] },
    )
  }
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{sessionId: string, targetWorkspaceId: string, stopActivity?: boolean}} request
 */
export async function transferSession(ctx, request) {
  const sessionId = String(request.sessionId)
  const targetWorkspaceId = String(request.targetWorkspaceId)
  const target = ctx.workspaceRegistry.get(targetWorkspaceId)
  if (target === undefined) {
    throw new SessionManagerError('workspace-not-found', 'the target workspace no longer exists', { workspaceId: targetWorkspaceId })
  }
  if (!await workspaceDirectoryAvailable(ctx, target)) {
    throw new SessionManagerError('workspace-missing-dir', 'the target workspace directory is missing', { workspaceId: targetWorkspaceId })
  }
  const source = sourceWorkspaceOf(ctx, sessionId)
  if (source !== undefined && String(source.id) === targetWorkspaceId) {
    throw new SessionManagerError('same-workspace', 'the session already belongs to this workspace', {
      sessionId,
      workspaceId: targetWorkspaceId,
    })
  }
  let sourceHeader
  try {
    sourceHeader = (await ctx.sessionQuery.readSession(sessionId)).session
  } catch (error) {
    throw new SessionManagerError('session-not-found', `the source session is unavailable: ${errorMessage(error)}`, { sessionId })
  }
  if (sourceHeader.origin === 'subagent' || sourceHeader.origin === 'side') {
    throw new SessionManagerError('unsupported-root-session', 'only an ordinary session can be transferred')
  }

  const tree = await resolveRootTrees(ctx, [sessionId])
  await stopOrReportActivity(ctx, [sessionId], tree.allIds, request.stopActivity === true, 'single')

  const archivePath = tempArchivePath(sessionId)
  const warnings = []
  let oldSessionTouched = false
  try {
    await exportToFile(ctx, sessionId, archivePath)
    const bytes = new Uint8Array(await readFile(archivePath))
    const parsedPreview = readSessionArchive(bytes, { projections: ctx.sessions.messageProjections ?? [] })
    const allArchiveIds = parsedPreview.logs.map(log => String(log.header.id))
    // Only the old tree itself may collide before deletion; every other id is a real conflict.
    const inspected = await inspectSessionArchive(ctx, bytes, targetWorkspaceId, { ignoreConflictIds: allArchiveIds })
    const title = inspected.title

    // Keep this pre-delete activity check tight: the session can become active again after stop.
    const lateActivity = await sessionActivity(ctx, sessionId)
    if (lateActivity.length > 0) {
      throw new SessionManagerError('session-active', 'the session started new work during transfer preparation', {
        sessionId,
        activity: lateActivity,
      })
    }
    await assertTransferSnapshot(ctx, sessionId, parsedPreview.logs)

    oldSessionTouched = true
    // The Session ID survives the move, so paused Automation rows targeting it
    // stay valid in the target workspace. Active schedules were stopped by the
    // workspace stop provider before this point.
    await deleteSessions(ctx, [sessionId], { stopActivity: false, cleanupSchedules: false })

    try {
      await importSessionArchive(ctx, bytes, targetWorkspaceId)
    } catch (error) {
      const code = error instanceof SessionManagerError ? error.code : 'transfer-import-failed'
      const importedSessionIds = error instanceof SessionManagerError && Array.isArray(error.details?.importedSessionIds)
        ? error.details.importedSessionIds
        : []
      throw new SessionManagerError(
        'transfer-import-failed',
        `the old session was deleted but importing into the target workspace failed: ${errorMessage(error)}`,
        { sessionId, workspaceId: targetWorkspaceId, backupPath: archivePath, importedSessionIds, causeCode: code },
      )
    }

    // Confirm the target now resolves the same Session ID and the workspace accounts it.
    const stored = await ctx.sessionPersistence.stat(sessionId)
    if (stored === undefined || !target.sessionIds.some(id => String(id) === sessionId)) {
      throw new SessionManagerError(
        'transfer-verify-failed',
        'the import reported success but the session is not visible in the target workspace',
        { sessionId, workspaceId: targetWorkspaceId, backupPath: archivePath },
      )
    }

    const cleaned = await removeArchive(archivePath, warnings)
    if (!cleaned) {
      ctx.logger?.warn?.(`session-manager: transferred ${sessionId}, but could not remove ${archivePath}`)
    }
    return {
      sessionId,
      workspaceId: targetWorkspaceId,
      workspaceTitle: target.title,
      title,
      backupRemoved: cleaned,
      warnings,
    }
  } catch (error) {
    if (oldSessionTouched && archivePath !== undefined) {
      // Preserve the snapshot after deletion started. Before deletion, remove the temp copy.
      if (!(error instanceof SessionManagerError && error.code === 'session-active')) {
        ctx.logger?.warn?.(`session-manager: transfer backup retained at ${archivePath}`)
      }
    } else {
      await removeArchive(archivePath, warnings)
    }
    if (error instanceof SessionManagerError) throw error
    throw new SessionManagerError(
      'transfer-failed',
      `transfer failed: ${errorMessage(error)}`,
      { sessionId, workspaceId: targetWorkspaceId, ...(oldSessionTouched ? { backupPath: archivePath } : {}) },
    )
  }
}
