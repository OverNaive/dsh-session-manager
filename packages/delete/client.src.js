/** Browser wiring of the Delete sessions component. The shared runtime is injected by the build. */

function createSessionManagerDelete(shared) {
  const ns = 'sessionManagerDelete'

  return {
    inject: ['slots', 'locale', 'contextMenus', 'sessions', 'workspaces', 'uiWorkspace'],
    apply(ctx) {
      const rt = shared.createRuntime(ctx, ns)

      ctx.slots.inject('contextMenu.icon', function* () {
        yield ctx.slots.register({ name: 'contextMenu.icon', key: 'sessionManager.delete' }, shared.TrashIcon)
      })

      ctx.effect(() => ctx.contextMenus.register({
        id: 'sessionManager.session-delete',
        target: 'session',
        order: 700,
        observe: () => [ctx.locale],
        resolve: (target) => {
          const t = rt.translate()
          return [{
            id: 'delete',
            label: t('menu.deleteSession'),
            icon: { key: 'sessionManager.delete' },
            danger: true,
            separatorBefore: true,
            afterContent: true,
            run: () => rt.actions.openDeleteSession(target.sessionId, target.displayTitle),
          }]
        },
      }), 'session-manager: session delete')

      ctx.effect(() => ctx.contextMenus.register({
        id: 'sessionManager.session-header-delete',
        target: 'sessionHeader',
        order: 700,
        observe: () => [ctx.locale],
        resolve: (target) => {
          const t = rt.translate()
          return [{
            id: 'delete',
            label: t('menu.deleteSession'),
            icon: { key: 'sessionManager.delete' },
            danger: true,
            separatorBefore: true,
            afterContent: true,
            run: () => rt.actions.openDeleteSession(target.sessionId),
          }]
        },
      }), 'session-manager: session header delete')

      ctx.effect(() => ctx.contextMenus.register({
        id: 'sessionManager.workspace-delete-all',
        target: 'workspace',
        order: 350,
        observe: () => [ctx.locale, ctx.workspaces.list],
        resolve: (target) => {
          const t = rt.translate()
          const workspace = ctx.workspaces.list.getSnapshot().items.find(item => item.workspaceId === target.workspaceId)
          if (workspace === undefined || workspace.sessionIds.length === 0) return []
          return [{
            id: 'delete-all',
            label: t('menu.deleteWorkspaceSessions'),
            icon: { key: 'sessionManager.delete' },
            danger: true,
            separatorBefore: true,
            run: () => rt.actions.openDeleteWorkspace(target),
          }]
        },
      }), 'session-manager: delete workspace sessions')

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'sessionManager.delete.dialog',
        locale: ns,
        inject: () => ({ hooks: { sessionManager: rt.store }, actions: rt.actions }),
      }, shared.Overlay))
    },
  }
}
