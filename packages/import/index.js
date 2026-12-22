/** Host half of the Import session component. */

import { registerImportRoute } from '@overnaive/dsh-session-manager-core'

export const name = 'session-import'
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
  registerImportRoute(ctx)
}
