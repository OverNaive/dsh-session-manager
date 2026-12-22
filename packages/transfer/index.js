/** Host half of the Transfer session component. */

import { registerTransferRoute } from '@overnaive/dsh-session-manager-core'

export const name = 'session-transfer'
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
  registerTransferRoute(ctx)
}
