/** Host half of the Delete sessions component. */

import { registerDeleteSessionRoute, registerDeleteWorkspaceSessionsRoute } from '@overnaive/dsh-session-manager-core'

export const name = 'session-delete'
export const inject = [
  'connection',
  'agents',
  'sessions',
  'sessionData',
  'sessionQuery',
  'sessionPersistence',
  'workspaceRegistry',
  'attachments',
]

/** @param {import('@deepseek-ai/cordis').Context} ctx */
export function apply(ctx) {
  registerDeleteSessionRoute(ctx)
  registerDeleteWorkspaceSessionsRoute(ctx)
}
