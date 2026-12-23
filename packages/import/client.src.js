/** Browser wiring of the Import session component. The shared runtime is injected by the build. */

function createSessionManagerImport(shared) {
  const ns = 'sessionManagerImport'

  return {
    inject: ['slots', 'locale', 'contextMenus', 'sessions', 'workspaces', 'uiWorkspace'],
    apply(ctx) {
      const rt = shared.createRuntime(ctx, ns)
      const translate = rt.translate
      const actions = rt.actions

      ctx.slots.inject('contextMenu.icon', function* () {
        yield ctx.slots.register({ name: 'contextMenu.icon', key: 'sessionManager.import' }, shared.ImportIcon)
      })

      ctx.effect(() => ctx.contextMenus.register({
        id: 'sessionManager.workspace-import',
        target: 'workspace',
        order: 150,
        observe: () => [ctx.locale],
        resolve: (target) => {
          const t = rt.translate()
          return [{
            id: 'import',
            label: t('menu.import'),
            icon: { key: 'sessionManager.import' },
            run: () => actions.openImport(target.workspaceId),
          }]
        },
      }), 'session-manager: workspace import')

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'sessionManager.import.dialog',
        locale: ns,
        inject: () => ({ hooks: { sessionManager: rt.store }, actions: rt.actions }),
      }, shared.Overlay))

      // DSH 0.4.0-alpha.1 has no extension slot inside the workspace section
      // header, so mount the import button into its existing action cluster.
      // Keep it present across React re-renders and hidden in the collapsed rail.
      ctx.effect(() => {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'dsm-header-import'
        button.innerHTML = [
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">',
          '<path d="M12 3v12"/>',
          '<path d="M8 11l4 4 4-4"/>',
          '<path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"/>',
          '</svg>',
        ].join('')
        const updateLabel = () => {
          const label = translate()('menu.import')
          button.setAttribute('aria-label', label)
          button.setAttribute('title', label)
        }
        const onClick = () => { actions.openImport() }
        const removeButton = () => { if (button.isConnected) button.remove() }
        let frame = 0
        const ensure = () => {
          const header = document.querySelector('[data-sidebar-workspace-header]')
          if (header === null) {
            removeButton()
            return
          }
          const actionsElement = header.querySelector('[class*="headerActions"]')
          const wide = header.querySelector('[class*="searchSlot"]') !== null
          if (actionsElement === null || !wide) {
            removeButton()
            return
          }
          for (const stray of document.querySelectorAll('.dsm-header-import')) {
            if (stray !== button) stray.remove()
          }
          if (button.parentElement !== actionsElement) actionsElement.appendChild(button)
          updateLabel()
        }
        const scheduleEnsure = () => {
          if (frame !== 0) return
          frame = requestAnimationFrame(() => { frame = 0; ensure() })
        }
        updateLabel()
        button.addEventListener('click', onClick)
        const observer = new MutationObserver(scheduleEnsure)
        observer.observe(document.body ?? document.documentElement, { childList: true, subtree: true })
        const unsubscribe = typeof ctx.locale.subscribe === 'function'
          ? ctx.locale.subscribe(updateLabel)
          : undefined
        ensure()
        return () => {
          observer.disconnect()
          if (frame !== 0) cancelAnimationFrame(frame)
          unsubscribe?.()
          button.removeEventListener('click', onClick)
          button.remove()
        }
      }, 'session-manager: workspace header import')
    },
  }
}
