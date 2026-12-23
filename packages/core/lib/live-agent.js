/**
 * Targeted teardown for a live root Session.
 *
 * DSH 0.4.0-alpha.1 exposes no public `closeSession`/`disposeAgent` call. A web
 * Session resumed by the built-in session controller owns a Cordis lifecycle
 * effect named `agentLoop.lifecycle(<sessionId>)` on that controller's fiber;
 * running that exact effect is the same cleanup Cordis would run on owner
 * unload. This module uses that narrow, version-pinned path and fails closed
 * when the expected effect cannot be found.
 */

import { SessionManagerError } from './errors.js'

const EFFECT = Symbol.for('cordis.effect')
const ORIGINAL = Symbol.for('cordis.original')
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function lifecycleEffectFor(ctx, sessionId) {
  const controller = ctx.get('sessionController')
  if (controller === undefined) return undefined
  const raw = controller[ORIGINAL] ?? controller
  const fiber = raw?.ctx?.fiber
  if (fiber === undefined || fiber._disposables === undefined) return undefined
  const label = `agentLoop.lifecycle(${String(sessionId)})`
  const matches = [...fiber._disposables].filter(dispose => dispose?.[EFFECT]?.label === label)
  return matches.length === 1 ? matches[0] : undefined
}

async function waitGone(ctx, sessionId, ms = 5000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (ctx.agents.get(sessionId) === undefined && ctx.sessions.get(sessionId) === undefined) return true
    await sleep(25)
  }
  return ctx.agents.get(sessionId) === undefined && ctx.sessions.get(sessionId) === undefined
}

/**
 * Release one live Agent and its Session, if any. Idempotent for cold sessions.
 * Subagent descendants must be drained first by the caller when the root has a
 * live subagent tree.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {string} sessionId
 */
export async function releaseLiveRoot(ctx, sessionId) {
  const agent = ctx.agents.get(sessionId)
  if (agent === undefined && ctx.sessions.get(sessionId) === undefined) return false
  if (agent === undefined) {
    // A live store entry without an Agent cannot be torn down safely by this plugin.
    throw new SessionManagerError(
      'session-in-use',
      'this session still has a live runtime entry that cannot be released; restart DSH and try again',
      { sessionId },
    )
  }
  const effect = lifecycleEffectFor(ctx, sessionId)
  if (effect === undefined) {
    throw new SessionManagerError(
      'session-in-use',
      'this session was opened by a runtime owner this plugin cannot release; restart DSH and try again',
      { sessionId },
    )
  }
  try {
    await effect()
  } catch (error) {
    throw new SessionManagerError(
      'session-in-use',
      `cannot close the live session before deletion: ${error instanceof Error ? error.message : String(error)}`,
      { sessionId },
    )
  }
  if (!await waitGone(ctx, sessionId)) {
    throw new SessionManagerError(
      'session-in-use',
      'the live session did not finish closing; try again after it becomes idle or restart DSH',
      { sessionId },
    )
  }
  return true
}

/**
 * Stop any resident local subagent tree rooted at a live ordinary Agent.
 * Uses only the public `ctx.subagents.drainDescendants` capability.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {string} sessionId
 */
export async function drainLiveSubagents(ctx, sessionId) {
  const root = ctx.agents.get(sessionId)
  if (root === undefined) return
  const subagents = ctx.get('subagents')
  if (subagents === undefined || typeof subagents.drainDescendants !== 'function') return
  await subagents.drainDescendants([root])
}

/** Wait for all named agents and sessions to disappear after teardown. */
export async function assertNotLive(ctx, sessionIds, ms = 5000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    const still = sessionIds.filter(id => ctx.agents.get(id) !== undefined || ctx.sessions.get(id) !== undefined)
    if (still.length === 0) return
    await sleep(25)
  }
  const still = sessionIds.filter(id => ctx.agents.get(id) !== undefined || ctx.sessions.get(id) !== undefined)
  if (still.length > 0) {
    throw new SessionManagerError(
      'session-in-use',
      'some live session runtimes did not close; restart DSH and try again',
      { sessionIds: still },
    )
  }
}
