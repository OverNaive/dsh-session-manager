import test from 'node:test'
import assert from 'node:assert/strict'

import { resolveRootTrees, workspaceRootSessionIds } from '../lib/delete.js'
import { SessionManagerError } from '../lib/errors.js'

function record(id, extra = {}) {
  return { header: { id, ...extra } }
}

function fakeContext(records, live = []) {
  const liveIds = new Set(live)
  return {
    sessionQuery: { listSessions: async () => records },
    agents: { get: id => (liveIds.has(id) ? { id } : undefined) },
    sessions: { get: id => (liveIds.has(id) ? { id } : undefined) },
    workspaceRegistry: {
      get: id => (id === 'workspace-a' ? { id, sessionIds: ['root', 'sub', 'fork'] } : undefined),
    },
  }
}

test('deletion tree follows only subagent descendants', async () => {
  const records = [
    record('root'),
    record('sub', { origin: 'subagent', parentSession: 'root', delegationDepth: 1 }),
    record('sub-sub', { origin: 'subagent', parentSession: 'sub', delegationDepth: 2 }),
    record('fork', { parentSession: 'root' }),
    record('side', { origin: 'side', parentSession: 'root' }),
    record('rewind', { origin: 'rewind', parentSession: 'root' }),
    record('other-root'),
  ]
  const result = await resolveRootTrees(fakeContext(records), ['root'])
  assert.deepEqual(result.roots, ['root'])
  assert.deepEqual(result.allIds, ['root', 'sub', 'sub-sub'])
})

test('multiple roots are de-duplicated and keep the caller order', async () => {
  const records = [
    record('root-1'),
    record('child-1', { origin: 'subagent', parentSession: 'root-1' }),
    record('root-2'),
    record('child-2', { origin: 'subagent', parentSession: 'root-2' }),
  ]
  const result = await resolveRootTrees(fakeContext(records), ['root-2', 'root-1', 'root-2'])
  assert.deepEqual(result.roots, ['root-2', 'root-1'])
  assert.deepEqual(result.allIds, ['root-2', 'child-2', 'root-1', 'child-1'])
})

test('a missing root is refused unless the caller allows missing members', async () => {
  const ctx = fakeContext([])
  await assert.rejects(resolveRootTrees(ctx, ['gone']), error => {
    assert.ok(error instanceof SessionManagerError)
    assert.equal(error.code, 'session-not-found')
    return true
  })
  assert.deepEqual(await resolveRootTrees(ctx, ['gone'], { allowMissing: true }), { roots: [], allIds: [] })
  assert.deepEqual(await resolveRootTrees(fakeContext([], ['live-root']), ['live-root']), {
    roots: ['live-root'],
    allIds: ['live-root'],
  })
})

test('workspace deletion roots include every accounted session, archived or not', () => {
  const ctx = fakeContext([])
  const result = workspaceRootSessionIds(ctx, 'workspace-a')
  assert.equal(result.workspace.id, 'workspace-a')
  assert.deepEqual(result.rootIds, ['root', 'sub', 'fork'])
  assert.throws(() => workspaceRootSessionIds(ctx, 'workspace-missing'), error => {
    assert.ok(error instanceof SessionManagerError)
    assert.equal(error.code, 'workspace-not-found')
    return true
  })
})

test('schedule cleanup removes only tasks targeted at the deleted sessions', async () => {
  const calls = []
  const items = [
    { id: 'task-session', target: { kind: 'session', sessionId: 'root' }, updatedAt: '2026-01-01T00:00:00.000Z' },
    { id: 'task-reserved', target: { kind: 'new_once', sessionId: 'sub' }, updatedAt: null },
    { id: 'task-other', target: { kind: 'session', sessionId: 'other' }, updatedAt: '2026-01-01T00:00:00.000Z' },
    { id: 'task-new', target: { kind: 'new', create: {} }, involvedSessionIds: ['root'], updatedAt: '2026-01-01T00:00:00.000Z' },
  ]
  const { cleanupScheduleReferences } = await import('../lib/delete.js')
  const schedule = {
    list: async ({ offset }) => ({
      items: offset === 0 ? items : [], shown: items.length, total: items.length, limit: 500, offset,
    }),
    edit: async (request) => {
      calls.push(request)
      return { id: request.id, deleted: true }
    },
  }
  const ctx = { get: name => (name === 'schedule' ? schedule : undefined) }
  const warnings = []
  const removed = await cleanupScheduleReferences(ctx, ['root', 'sub'], warnings)
  assert.equal(removed, 2)
  assert.deepEqual(calls, [
    { id: 'task-session', action: 'delete', expectedUpdatedAt: '2026-01-01T00:00:00.000Z' },
    { id: 'task-reserved', action: 'delete', expectedUpdatedAt: null },
  ])
  assert.deepEqual(warnings, [])
})

test('schedule cleanup is optional and reports listing failures without failing deletion', async () => {
  const { cleanupScheduleReferences } = await import('../lib/delete.js')
  const warnings = []
  const missing = { get: () => undefined }
  assert.equal(await cleanupScheduleReferences(missing, ['root'], warnings), 0)
  assert.deepEqual(warnings, [])

  const failing = { get: () => ({ list: async () => { throw new Error('schedule unavailable') }, edit: async () => ({ deleted: true }) }) }
  assert.equal(await cleanupScheduleReferences(failing, ['root'], warnings), 0)
  assert.match(warnings[0], /schedule cleanup skipped/)
})
