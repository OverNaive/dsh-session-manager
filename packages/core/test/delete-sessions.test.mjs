import test from 'node:test'
import assert from 'node:assert/strict'

import { deleteSessions } from '../lib/delete.js'
import { SessionManagerError } from '../lib/errors.js'

function record(id, extra = {}) {
  return { header: { id, ...extra } }
}

function makeContext({ records, reserve }) {
  const state = { released: [], deleted: [], removedEvents: [], cacheDeletes: [], unarchived: [], unpinned: [] }
  const reservation = (id) => ({
    delete: async () => { state.deleted.push(id) },
    release: async () => { state.released.push(id) },
  })
  const ctx = {
    sessionQuery: {
      listSessions: async () => records,
      readSession: async id => ({ session: { id }, events: [] }),
    },
    agents: { get: () => undefined },
    sessions: { get: () => undefined },
    waterfall: async () => [],
    parallel: async () => [],
    workspaceRegistry: {
      list: () => [],
      unarchiveSession: async id => { state.unarchived.push(id) },
      unpinSession: async id => { state.unpinned.push(id) },
    },
    sessionPersistence: {
      capabilities: () => ({ delete: true }),
      reserveDeletion: async (id) => reserve === undefined ? reservation(id) : reserve(id, state, reservation),
    },
    get: (name) => name === 'storageDomain'
      ? { get: () => ({ table: () => ({ delete: async id => { state.cacheDeletes.push(id) } }) }) }
      : undefined,
    emit: (...args) => { state.removedEvents.push(args) },
  }
  return { ctx, state }
}

test('deleteSessions reserves and deletes every session through SessionPersistence', async () => {
  const records = [
    record('root'),
    record('sub', { origin: 'subagent', parentSession: 'root', delegationDepth: 1 }),
  ]
  const { ctx, state } = makeContext({ records })
  const result = await deleteSessions(ctx, ['root'])

  assert.deepEqual(result.deletedSessionIds, ['root'])
  assert.deepEqual(result.deletedTreeSessionIds, ['root', 'sub'])
  assert.deepEqual(state.deleted, ['root', 'sub'])
  assert.deepEqual(state.cacheDeletes, ['root', 'sub'])
  assert.deepEqual(state.removedEvents, [['api-session/removed', 'root'], ['api-session/removed', 'sub']])
})

test('a failed reservation releases earlier reservations and reports session-in-use', async () => {
  const records = [record('root'), record('sub', { origin: 'subagent', parentSession: 'root' })]
  const { ctx, state } = makeContext({
    records,
    reserve: (id, recorded, fallback) => {
      if (id === 'sub') {
        const error = new Error('already owned')
        error.name = 'SessionAlreadyOwnedError'
        throw error
      }
      const reservation = fallback(id)
      return reservation
    },
  })

  await assert.rejects(deleteSessions(ctx, ['root']), (error) => {
    assert.ok(error instanceof SessionManagerError)
    assert.equal(error.code, 'session-in-use')
    return true
  })
  assert.deepEqual(state.released, ['root'])
  assert.deepEqual(state.deleted, [])
})

test('a failed delete releases the remaining reservations and reports delete-failed', async () => {
  const records = [record('root'), record('sub', { origin: 'subagent', parentSession: 'root' })]
  const { ctx, state } = makeContext({
    records,
    reserve: (id, recorded, fallback) => {
      if (id !== 'sub') return fallback(id)
      return {
        delete: async () => { throw new Error('disk unavailable') },
        release: async () => { state.released.push(id) },
      }
    },
  })

  await assert.rejects(deleteSessions(ctx, ['root']), (error) => {
    assert.ok(error instanceof SessionManagerError)
    assert.equal(error.code, 'delete-failed')
    assert.deepEqual(error.details.deletedSessionIds, ['root'])
    assert.equal(error.details.failures[0].sessionId, 'sub')
    return true
  })
  assert.deepEqual(state.deleted, ['root'])
  assert.deepEqual(state.released.sort(), ['root', 'sub'])
})

test('a store that cannot delete sessions is refused before reserving anything', async () => {
  const records = [record('root')]
  const { ctx, state } = makeContext({ records })
  ctx.sessionPersistence.capabilities = () => ({ delete: false })

  await assert.rejects(deleteSessions(ctx, ['root']), (error) => {
    assert.ok(error instanceof SessionManagerError)
    assert.equal(error.code, 'unsupported-storage')
    return true
  })
  assert.deepEqual(state.released, [])
  assert.deepEqual(state.deleted, [])
})
