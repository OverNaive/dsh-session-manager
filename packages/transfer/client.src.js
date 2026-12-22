/** Browser wiring of the Transfer session component. The shared runtime is injected by the build. */

function createSessionManagerTransfer(shared) {
  const ns = 'sessionManagerTransfer'

  return {
    inject: ['slots', 'locale', 'contextMenus', 'sessions', 'workspaces', 'uiWorkspace'],
    apply(ctx) {
      const rt = shared.createRuntime(ctx, ns)
      const { store, actions, workspaceViewOf, sessionSummary, sessionLabel, workspaceOfSession } = rt

      ctx.slots.inject('contextMenu.icon', function* () {
        yield ctx.slots.register({ name: 'contextMenu.icon', key: 'sessionManager.transfer' }, shared.TransferIcon)
      })

      ctx.effect(() => ctx.contextMenus.register({
        id: 'sessionManager.session-transfer',
        target: 'session',
        order: 560,
        observe: () => [ctx.locale, ctx.sessions.list],
        resolve: (target) => {
          const t = rt.translate()
          const summary = rt.sessionSummary(target.sessionId)
          if (summary?.origin === 'subagent' || summary?.origin === 'side') return []
          return [{
            id: 'transfer',
            label: t('menu.transfer'),
            icon: { key: 'sessionManager.transfer' },
            run: () => actions.openTransfer(target.sessionId, target.displayTitle),
          }]
        },
      }), 'session-manager: session transfer')

      ctx.effect(() => ctx.contextMenus.register({
        id: 'sessionManager.session-header-transfer',
        target: 'sessionHeader',
        order: 690,
        observe: () => [ctx.locale, ctx.sessions.list],
        resolve: (target) => {
          const t = rt.translate()
          const summary = rt.sessionSummary(target.sessionId)
          const ordinary = summary?.origin !== 'subagent' && summary?.origin !== 'side'
          return ordinary
            ? [{
                id: 'transfer',
                label: t('menu.transfer'),
                icon: { key: 'sessionManager.transfer' },
                run: () => actions.openTransfer(target.sessionId),
              }]
            : []
        },
      }), 'session-manager: session header transfer')

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'sessionManager.transfer.dialog',
        locale: ns,
        inject: () => ({ hooks: { sessionManager: store }, actions }),
      }, shared.Overlay))

      // Drag a session row onto a workspace header. The menu path above is the
      // complete fallback; this is a progressive enhancement over the rows'
      // existing application/x-dsh-session drag data and public workspace list.
      ctx.effect(() => {
        function workspaceRowAt(x, y) {
          const element = document.elementFromPoint(x, y)
          const row = element?.closest?.('[data-row-key^="workspace:"]')
          if (row === null || row === undefined) return undefined
          const key = row.getAttribute('data-row-key')
          if (typeof key !== 'string' || !key.startsWith('workspace:')) return undefined
          const workspaceId = key.slice('workspace:'.length)
          if (workspaceViewOf(workspaceId) === undefined) return undefined
          return { workspaceId, element: row }
        }
        function sameDrag(current, targetWorkspaceId, rect) {
          if (current.targetWorkspaceId !== targetWorkspaceId) return false
          if (rect === null) return current.rect === null
          if (current.rect === null) return false
          return current.rect.top === rect.top && current.rect.left === rect.left
            && current.rect.width === rect.width && current.rect.height === rect.height
        }
        const onDragStart = (event) => {
          const transfer = event.dataTransfer
          if (transfer === null || transfer === undefined) return
          if (!Array.from(transfer.types ?? []).includes('application/x-dsh-session')) return
          if (store.getSnapshot().dialog !== null) return
          const sessionId = transfer.getData('application/x-dsh-session') || transfer.getData('text/plain')
          if (typeof sessionId !== 'string' || sessionId === '') return
          const summary = sessionSummary(sessionId)
          if (summary === undefined || summary.origin === 'subagent' || summary.origin === 'side') return
          store.set({
            ...store.getSnapshot(),
            drag: {
              sessionId,
              title: sessionLabel(sessionId),
              sourceWorkspaceId: workspaceOfSession(sessionId)?.workspaceId ?? null,
              targetWorkspaceId: null,
              rect: null,
            },
          })
        }
        const onDragOver = (event) => {
          const state = store.getSnapshot()
          const drag = state.drag
          if (drag === null || drag === undefined) return
          if (event.dataTransfer === null || event.dataTransfer === undefined) return
          if (!Array.from(event.dataTransfer.types ?? []).includes('application/x-dsh-session')) return
          const hit = workspaceRowAt(event.clientX, event.clientY)
          let targetWorkspaceId = null
          let rect = null
          if (hit !== undefined && hit.workspaceId !== drag.sourceWorkspaceId) {
            const box = hit.element.getBoundingClientRect()
            targetWorkspaceId = hit.workspaceId
            rect = {
              top: Math.round(box.top), left: Math.round(box.left),
              width: Math.round(box.width), height: Math.round(box.height),
            }
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
          } else {
            event.dataTransfer.dropEffect = 'none'
          }
          if (!sameDrag(drag, targetWorkspaceId, rect)) {
            store.set({ ...state, drag: { ...drag, targetWorkspaceId, rect } })
          }
        }
        const onDrop = (event) => {
          const state = store.getSnapshot()
          const drag = state.drag
          if (drag === null || drag === undefined) return
          const hit = workspaceRowAt(event.clientX, event.clientY)
          const targetWorkspaceId = drag.targetWorkspaceId ?? hit?.workspaceId ?? null
          if (targetWorkspaceId === null || targetWorkspaceId === drag.sourceWorkspaceId) return
          event.preventDefault()
          event.stopPropagation()
          store.set({ ...state, drag: null })
          actions.openTransfer(drag.sessionId, drag.title, targetWorkspaceId)
        }
        const onDragEnd = () => {
          const state = store.getSnapshot()
          if (state.drag !== null && state.drag !== undefined) store.set({ ...state, drag: null })
        }
        document.addEventListener('dragstart', onDragStart)
        document.addEventListener('dragover', onDragOver)
        document.addEventListener('drop', onDrop)
        document.addEventListener('dragend', onDragEnd)
        return () => {
          document.removeEventListener('dragstart', onDragStart)
          document.removeEventListener('dragover', onDragOver)
          document.removeEventListener('drop', onDrop)
          document.removeEventListener('dragend', onDragEnd)
        }
      }, 'session-manager: drag to workspace')
    },
  }
}
