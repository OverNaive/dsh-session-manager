import test from 'node:test'
import assert from 'node:assert/strict'

import { stopOrReportActivity } from '../lib/delete.js'

test('stopping active sessions carries both the alpha.1 and alpha.2+ stop payload fields', async () => {
  const active = new Set(['root', 'sub'])
  const dispatched = []
  const stoppedByOldListener = []
  const stoppedByNewListener = []
  const listeners = [
    ({ sessionId }) => {
      assert.equal(typeof sessionId, 'string')
      stoppedByOldListener.push(sessionId)
    },
    ({ sessionIds }) => {
      assert.ok(Array.isArray(sessionIds))
      stoppedByNewListener.push(...sessionIds)
    },
  ]
  const ctx = {
    agents: { get: () => undefined },
    get: () => undefined,
    waterfall: async (event, { sessionId }) => {
      assert.equal(event, 'workspace/session-activity')
      return active.has(sessionId) ? [{ kind: 'turn' }] : []
    },
    parallel: async (event, payload) => {
      assert.equal(event, 'workspace/session-stop')
      dispatched.push(payload)
      for (const listener of listeners) listener(payload)
      for (const sessionId of payload.sessionIds) active.delete(sessionId)
    },
  }

  await stopOrReportActivity(ctx, ['root'], ['root', 'sub'], true)

  assert.deepEqual(dispatched, [
    { sessionId: 'root', sessionIds: ['root'] },
    { sessionId: 'sub', sessionIds: ['sub'] },
  ])
  assert.deepEqual(stoppedByOldListener, ['root', 'sub'])
  assert.deepEqual(stoppedByNewListener, ['root', 'sub'])
  assert.equal(active.size, 0)
})
