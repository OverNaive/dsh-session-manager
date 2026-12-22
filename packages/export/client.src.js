/** Browser wiring of the Export session component. The shared runtime is injected by the build. */

function createSessionManagerExport(shared) {
  const ns = 'sessionManagerExport'

  return {
    inject: ['slots', 'locale', 'contextMenus', 'sessions', 'sessionLogDownload'],
    apply(ctx) {
      const rt = shared.createRuntime(ctx, ns)

      ctx.slots.inject('contextMenu.icon', function* () {
        yield ctx.slots.register({ name: 'contextMenu.icon', key: 'sessionManager.export' }, shared.ExportIcon)
      })

      ctx.effect(() => ctx.contextMenus.register({
        id: 'sessionManager.session-export',
        target: 'session',
        order: 550,
        observe: () => [ctx.locale, ctx.sessions.list],
        resolve: (target) => {
          const t = rt.translate()
          const summary = rt.sessionSummary(target.sessionId)
          if (summary?.origin === 'subagent' || summary?.origin === 'side') return []
          return [{
            id: 'export',
            label: t('menu.export'),
            icon: { key: 'sessionManager.export' },
            run: () => rt.actions.exportSession(target.sessionId),
          }]
        },
      }), 'session-manager: export session')
    },
  }
}
