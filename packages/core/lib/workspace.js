/** Workspace directory access for DSH 0.4+: a workspace owns a default environment. */

/**
 * The main directory of the workspace's default environment, where its new
 * Sessions start and where an imported Session's working directory is set.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ defaultEnvironmentId: string }} workspace
 */
export function workspaceMainDirectory(ctx, workspace) {
  return ctx.workspaceRegistry.environments.mainDirectory(workspace.defaultEnvironmentId)
}

/**
 * Identity of the saved environment a workspace follows.
 * @param {{ defaultEnvironmentId: string }} workspace
 */
export function workspaceEnvironmentId(workspace) {
  return workspace.defaultEnvironmentId
}

/**
 * Whether the workspace's main directory is currently an existing directory on
 * this Host. `environments.unavailable` performs the same filesystem check the
 * registry applies when an environment's resources are changed.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ defaultEnvironmentId: string }} workspace
 */
export async function workspaceDirectoryAvailable(ctx, workspace) {
  const path = workspaceMainDirectory(ctx, workspace)
  const unavailable = await ctx.workspaceRegistry.environments.unavailable([{ kind: 'dir', path }])
  return unavailable.length === 0
}
