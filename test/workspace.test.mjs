import test from 'node:test'
import assert from 'node:assert/strict'

import {
  workspaceDirectoryAvailable,
  workspaceEnvironmentId,
  workspaceMainDirectory,
} from '../packages/core/lib/workspace.js'

test('workspace directory access reads the default environment in DSH 0.4', async () => {
  const calls = []
  const ctx = {
    workspaceRegistry: {
      environments: {
        mainDirectory: (environmentId) => {
          calls.push(['mainDirectory', environmentId])
          return '/project'
        },
        unavailable: async (resources) => {
          calls.push(['unavailable', resources])
          return []
        },
      },
    },
  }
  const workspace = { defaultEnvironmentId: 'environment-1' }
  assert.equal(workspaceEnvironmentId(workspace), 'environment-1')
  assert.equal(workspaceMainDirectory(ctx, workspace), '/project')
  assert.equal(await workspaceDirectoryAvailable(ctx, workspace), true)
  assert.deepEqual(calls, [
    ['mainDirectory', 'environment-1'],
    ['mainDirectory', 'environment-1'],
    ['unavailable', [{ kind: 'dir', path: '/project' }]],
  ])
})

test('a missing main directory is reported as unavailable', async () => {
  const ctx = {
    workspaceRegistry: {
      environments: {
        mainDirectory: () => '/missing',
        unavailable: async resources => resources,
      },
    },
  }
  assert.equal(await workspaceDirectoryAvailable(ctx, { defaultEnvironmentId: 'environment-1' }), false)
})
