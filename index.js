/** Host half of Session manager. See README.md for use and limitations. */

import { registerSessionManagerRoutes } from './lib/host.js'

export const name = 'session-manager'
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
  registerSessionManagerRoutes(ctx)
}
