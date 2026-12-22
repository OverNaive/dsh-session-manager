/** Owner-only `/api` routes for the Session manager feature components. */

import { SessionManagerError, apiError, errorMessage } from './errors.js'
import { ARCHIVE_LIMITS } from './archive.js'
import { importSessionArchive } from './import.js'
import { deleteSessions, workspaceRootSessionIds } from './delete.js'
import { transferSession } from './transfer.js'

export const ROUTES = Object.freeze({
  import: '/api/session-manager/import',
  transfer: '/api/session-manager/transfer',
  deleteSession: '/api/session-manager/delete-session',
  deleteWorkspaceSessions: '/api/session-manager/delete-workspace-sessions',
})

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

const STATUS_BY_CODE = {
  'session-not-found': 404,
  'workspace-not-found': 404,
  'session-id-conflict': 409,
  'session-active': 409,
  'sessions-active': 409,
  'session-in-use': 409,
  'same-workspace': 409,
  busy: 409,
  'archive-too-large': 413,
}

function failure(error) {
  const payload = apiError(error)
  return json({ ok: false, error: payload }, STATUS_BY_CODE[payload.code] ?? 400)
}

function requireObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  return value
}

function textField(value, name) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new SessionManagerError('bad-request', `${name} is required`)
  }
  return value
}

async function readJsonRequest(request) {
  const contentType = request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase()
  if (contentType !== 'application/json') {
    throw new SessionManagerError('bad-request', 'content type must be application/json')
  }
  let value
  try {
    value = requireObject(await request.json())
  } catch {
    throw new SessionManagerError('bad-request', 'request body is not valid JSON')
  }
  if (value === undefined) throw new SessionManagerError('bad-request', 'request body must be a JSON object')
  return value
}

async function readUpload(request) {
  const contentType = request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase()
  if (contentType !== 'application/octet-stream') {
    throw new SessionManagerError('bad-request', 'content type must be application/octet-stream')
  }
  const declared = Number(request.headers.get('content-length') ?? Number.NaN)
  if (Number.isFinite(declared) && declared > ARCHIVE_LIMITS.maxUploadBytes) {
    await request.body?.cancel()
    throw new SessionManagerError('archive-too-large', `archive exceeds ${ARCHIVE_LIMITS.maxUploadBytes} bytes`, {
      maxUploadBytes: ARCHIVE_LIMITS.maxUploadBytes,
    })
  }
  if (request.body === null) throw new SessionManagerError('invalid-archive', 'empty upload')
  const chunks = []
  let total = 0
  try {
    for await (const chunk of request.body) {
      const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk)
      total += bytes.byteLength
      if (total > ARCHIVE_LIMITS.maxUploadBytes) {
        await request.body.cancel().catch(() => {})
        throw new SessionManagerError('archive-too-large', `archive exceeds ${ARCHIVE_LIMITS.maxUploadBytes} bytes`, {
          maxUploadBytes: ARCHIVE_LIMITS.maxUploadBytes,
        })
      }
      chunks.push(bytes)
    }
  } catch (error) {
    if (error instanceof SessionManagerError) throw error
    throw new SessionManagerError('invalid-archive', `upload was interrupted: ${errorMessage(error)}`)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

// One lock for every Session manager mutation, whichever feature component
// registers the route. The module is shared by all four feature entries through
// the same core package instance, so a delete cannot interleave with an import
// or transfer while another component is toggled off.
let busy = false

async function exclusive(operation) {
  if (busy) throw new SessionManagerError('busy', 'another session-management operation is still running')
  busy = true
  try {
    return await operation()
  } finally {
    busy = false
  }
}

/**
 * Register the streaming single-session import route.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function registerImportRoute(ctx) {
  const importRoute = async (request) => {
    try {
      const workspaceId = new URL(request.url).searchParams.get('workspaceId')
      if (workspaceId === null || workspaceId.trim() === '') {
        return failure(new SessionManagerError('bad-request', 'workspaceId is required'))
      }
      const bytes = await readUpload(request)
      const result = await exclusive(() => importSessionArchive(ctx, bytes, workspaceId))
      return json({ ok: true, ...result })
    } catch (error) {
      ctx.logger.warn(`session-manager: import failed: ${errorMessage(error)}`)
      return failure(error)
    }
  }
  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTES.import,
    methods: ['POST'],
    requestBody: 'streaming',
    fetch: importRoute,
  }), 'session-manager: import route')
}

/**
 * Register the route that transfers a session to another workspace.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function registerTransferRoute(ctx) {
  const transferRoute = async (request) => {
    try {
      const body = await readJsonRequest(request)
      const sessionId = textField(body.sessionId, 'sessionId')
      const targetWorkspaceId = textField(body.targetWorkspaceId, 'targetWorkspaceId')
      const result = await exclusive(() => transferSession(ctx, {
        sessionId,
        targetWorkspaceId,
        stopActivity: body.stopActivity === true,
      }))
      return json({ ok: true, ...result })
    } catch (error) {
      ctx.logger.warn(`session-manager: transfer failed: ${errorMessage(error)}`)
      return failure(error)
    }
  }
  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTES.transfer,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: transferRoute,
  }), 'session-manager: transfer route')
}

/**
 * Register the route that deletes one session.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function registerDeleteSessionRoute(ctx) {
  const deleteSessionRoute = async (request) => {
    try {
      const body = await readJsonRequest(request)
      const sessionId = textField(body.sessionId, 'sessionId')
      const result = await exclusive(() => deleteSessions(ctx, [sessionId], {
        stopActivity: body.stopActivity === true,
        reportMode: 'single',
      }))
      return json({ ok: true, ...result })
    } catch (error) {
      ctx.logger.warn(`session-manager: delete session failed: ${errorMessage(error)}`)
      return failure(error)
    }
  }
  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTES.deleteSession,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: deleteSessionRoute,
  }), 'session-manager: delete session route')
}

/**
 * Register the route that deletes every root session in one workspace.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function registerDeleteWorkspaceSessionsRoute(ctx) {
  const deleteWorkspaceSessionsRoute = async (request) => {
    try {
      const body = await readJsonRequest(request)
      const workspaceId = textField(body.workspaceId, 'workspaceId')
      const { rootIds } = workspaceRootSessionIds(ctx, workspaceId)
      const result = await exclusive(() => deleteSessions(ctx, rootIds, {
        stopActivity: body.stopActivity === true,
        allowMissing: true,
        reportMode: 'workspace',
      }))
      return json({ ok: true, workspaceId, ...result })
    } catch (error) {
      ctx.logger.warn(`session-manager: delete workspace sessions failed: ${errorMessage(error)}`)
      return failure(error)
    }
  }
  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTES.deleteWorkspaceSessions,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: deleteWorkspaceSessionsRoute,
  }), 'session-manager: delete workspace sessions route')
}
