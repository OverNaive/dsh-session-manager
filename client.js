window.__ModuleLoader__.load({
  id: '@overnaive/dsh-session-manager',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const NS = 'sessionManager'
    const MAX_UPLOAD_BYTES = 256 * 1024 * 1024
    const ROUTES = {
      import: 'api/session-manager/import',
      transfer: 'api/session-manager/transfer',
      deleteSession: 'api/session-manager/delete-session',
      deleteWorkspaceSessions: 'api/session-manager/delete-workspace-sessions',
    }

    const en = {
      'common.untitled': 'Untitled session',
      'common.untitledWorkspace': 'Workspace',
      'dialog.close': 'Close dialog',
      'dialog.cancel': 'Cancel',
      'dialog.closeAction': 'Close',
      'menu.export': 'Export session',
      'menu.transfer': 'Transfer to workspace',
      'menu.deleteSession': 'Delete session',
      'menu.import': 'Import session',
      'menu.deleteWorkspaceSessions': 'Delete all sessions in this workspace',
      'action.open': 'Open',
      'deleteSession.title': 'Delete session?',
      'deleteSession.description': 'Permanently delete “{title}”? This removes the session log, subagent logs, related records, and attachments used only by this session. It cannot be undone. Workspace folders and project files are not touched.',
      'deleteSession.activeTitle': 'The session is still running',
      'deleteSession.activeDescription': 'The following work is still active. Stop it to delete this session:',
      'deleteSession.runningTitle': 'Deleting session…',
      'deleteSession.runningLabel': 'Deleting “{title}”…',
      'deleteSession.errorTitle': 'Could not delete the session',
      'deleteSession.confirm': 'Delete session',
      'deleteSession.stopConfirm': 'Stop and delete',
      'deleteWorkspace.title': 'Delete all sessions in this workspace?',
      'deleteWorkspace.description': 'Permanently delete every session in “{workspace}”? This includes {count} sessions in total and {archived} archived sessions. Subagent logs and attachments used only by these sessions are removed; workspace folders and project files are not touched.',
      'deleteWorkspace.activeTitle': 'Some sessions are still running',
      'deleteWorkspace.activeDescription': 'The following sessions still have active work. Stop it to delete all sessions:',
      'deleteWorkspace.runningTitle': 'Deleting sessions…',
      'deleteWorkspace.runningLabel': 'Deleting all sessions in “{workspace}”…',
      'deleteWorkspace.errorTitle': 'Could not delete the sessions',
      'deleteWorkspace.confirm': 'Delete all sessions',
      'deleteWorkspace.stopConfirm': 'Stop all and delete',
      'transfer.title': 'Transfer “{title}”',
      'transfer.description': 'Transfer this session to another workspace. Later messages and tool calls will use the target workspace directory. History and the original Session ID are preserved, and project files are not moved.',
      'transfer.target': 'Target workspace',
      'transfer.choose': 'Choose a workspace…',
      'transfer.confirm': 'Transfer',
      'transfer.addWorkspace': 'Add workspace…',
      'transfer.noTargets': 'No other workspace is available. Add a workspace first.',
      'transfer.note': 'Transfer exports the session, deletes the old copy, imports the export into the target workspace, then removes the temporary ZIP. The temporary ZIP is kept only if a step after deletion fails.',
      'transfer.activeTitle': 'The session is still running',
      'transfer.activeDescription': 'The following work is still active. Stop it to transfer this session:',
      'transfer.runningTitle': 'Transferring session…',
      'transfer.runningLabel': 'Transferring “{title}” to “{workspace}”…',
      'transfer.errorTitle': 'Could not transfer the session',
      'transfer.stopConfirm': 'Stop and transfer',
      'import.title': 'Import session',
      'import.description': 'Choose one single-session ZIP downloaded from “Download session log” and a workspace to receive it. The original session ID, title, history, subagents, and attachments are preserved.',
      'import.file': 'Session ZIP',
      'import.chooseFile': 'Choose ZIP file…',
      'import.replaceFile': 'Choose another file…',
      'import.drop': 'Drop a session ZIP here, or use the button to choose one.',
      'import.workspace': 'Import into',
      'import.chooseWorkspace': 'Choose a workspace…',
      'import.addWorkspace': 'Add workspace…',
      'import.confirm': 'Import session',
      'import.uploading': 'Uploading…',
      'import.uploadingIndeterminate': 'Uploading the session ZIP…',
      'import.importing': 'Validating and importing…',
      'import.note': 'Only single-session session-log ZIPs are supported. A workspace exported as several separate ZIPs must be imported one session at a time. A session ID that already exists is refused; nothing is overwritten.',
      'import.titleBusy': 'Importing session…',
      'import.errorTitle': 'Could not import the session',
      'import.noWorkspaces': 'No workspace is available. Add one first.',
      'activity.turn': 'A turn is still running',
      'activity.subagent': 'Running subagents: {names}',
      'activity.job': 'Background jobs: {names}',
      'activity.schedule': 'Active reminders: {names}',
      'activity.goal': 'An armed goal can continue this session: {names}',
      'activity.other': 'Running work ({kind}){names}',
      'toast.deleted': 'Session deleted',
      'toast.deletedWorkspace': 'Sessions deleted: {count}',
      'toast.imported': 'Session imported',
      'toast.transferred': 'Transferred to “{workspace}”',
      'toast.actionFailed': 'Could not complete the action',
      'toast.exportUnavailable': 'Session export is unavailable',
      'toast.exportRootOnly': 'Only ordinary sessions can be exported. Subagent and side sessions are included with their root or managed separately.',
      'toast.cleanupWarnings': 'The action completed, but some cleanup reported warnings: {details}',
      'error.invalid-archive': 'This file is not a valid single-session DSH session-log ZIP.',
      'error.archive-too-large': 'This session ZIP is too large to import.',
      'error.invalid-session-log': 'The session log failed validation. The file may be damaged or from an incompatible DSH version.',
      'error.unsupported-session-format': 'This session log format is not supported by this DSH version.',
      'error.unsupported-root-session': 'Subagent and side sessions cannot be the root of an export/import or transfer. Choose an ordinary session.',
      'error.missing-attachment': 'The ZIP is missing one or more attachments and cannot be imported completely.',
      'error.invalid-attachment': 'An attachment in the ZIP could not be validated or stored.',
      'error.unsupported-attachment': 'The ZIP contains an attachment type that cannot be imported.',
      'error.workspace-not-found': 'The selected workspace no longer exists. Choose another workspace.',
      'error.workspace-missing-dir': 'The selected workspace folder is missing. Restore it or choose another workspace.',
      'error.session-not-found': 'The session no longer exists.',
      'error.session-id-conflict': 'A session with this ID already exists in this DSH: {sessionIds}. Nothing was overwritten.',
      'error.session-active': 'The session still has running work.',
      'error.sessions-active': 'One or more sessions still have running work.',
      'error.stop-timeout': 'The running work did not stop in time. Try again after it finishes.',
      'error.session-in-use': 'The session is still in use by a runtime and could not be closed safely. Restart DSH and try again.',
      'error.unsupported-storage': 'Deleting is only supported with the current JSONL session store.',
      'error.agent-preset-unavailable': 'The target DSH has no usable agent preset for this log: {presets}.',
      'error.same-workspace': 'The session already belongs to that workspace.',
      'error.busy': 'Another session-management operation is still running. Try again in a moment.',
      'error.bad-request': 'The request was not valid.',
      'error.import-unavailable': 'Importing is unavailable because a required DSH service is not mounted.',
      'error.import-attach-failed': 'The imported session could not be added to the workspace.',
      'error.import-failed': 'The session could not be imported.',
      'error.transfer-import-failed': 'The old session was deleted, but importing it into the target workspace failed. A backup ZIP was kept at: {path}',
      'error.transfer-changed': 'The session changed while the transfer was being prepared. Nothing was deleted; try again.',
      'error.transfer-verify-failed': 'The import did not become visible in the target workspace. Keep this backup ZIP: {path}',
      'error.transfer-failed': 'The transfer failed.',
      'error.delete-failed': 'Some session files could not be deleted.',
      'error.export-unavailable': 'The built-in session export service is unavailable.',
      'error.not-zip': 'Please choose a .zip file.',
      'error.file-too-large': 'This ZIP is too large to import (maximum 256 MB).',
      'error.network': 'The request could not be sent to the DSH Host.',
      'error.http': 'The DSH Host refused the request.',
      'error.unknown': 'An unexpected error occurred.',
      'error.reason': 'Details: {reason}',
      'error.backupPath': 'Backup ZIP: {path}',
      'error.partialImport': 'Sessions already written: {count}.',
    }

    const zh = {
      'common.untitled': '未命名会话',
      'common.untitledWorkspace': '工作区',
      'dialog.close': '关闭对话框',
      'dialog.cancel': '取消',
      'dialog.closeAction': '关闭',
      'menu.export': '导出会话',
      'menu.transfer': '转移到工作区',
      'menu.deleteSession': '删除会话',
      'menu.import': '导入会话',
      'menu.deleteWorkspaceSessions': '删除本工作区所有会话',
      'action.open': '打开',
      'deleteSession.title': '删除会话？',
      'deleteSession.description': '将永久删除“{title}”的会话日志、子智能体日志、关联记录，以及仅由该会话使用的附件，无法恢复。不会删除工作区目录和项目文件。',
      'deleteSession.activeTitle': '会话仍在运行',
      'deleteSession.activeDescription': '以下工作仍在进行。需要先停止这些工作，再删除会话：',
      'deleteSession.runningTitle': '正在删除会话…',
      'deleteSession.runningLabel': '正在删除“{title}”…',
      'deleteSession.errorTitle': '删除会话失败',
      'deleteSession.confirm': '删除会话',
      'deleteSession.stopConfirm': '停止并删除',
      'deleteWorkspace.title': '删除本工作区的全部会话？',
      'deleteWorkspace.description': '将永久删除“{workspace}”中的全部会话（共 {count} 个，其中 {archived} 个已归档）。这些会话的子智能体日志及独占附件也会删除；不会删除工作区目录和项目文件。',
      'deleteWorkspace.activeTitle': '仍有会话在运行',
      'deleteWorkspace.activeDescription': '以下会话仍有正在进行的工作。需要先停止这些工作，再删除全部会话：',
      'deleteWorkspace.runningTitle': '正在删除会话…',
      'deleteWorkspace.runningLabel': '正在删除“{workspace}”中的全部会话…',
      'deleteWorkspace.errorTitle': '删除会话失败',
      'deleteWorkspace.confirm': '删除全部会话',
      'deleteWorkspace.stopConfirm': '全部停止并删除',
      'transfer.title': '转移“{title}”',
      'transfer.description': '将这个会话转移到另一个工作区。之后的续聊和工具调用将使用目标工作区目录；历史记录和原 Session ID 保留，项目文件不会移动。',
      'transfer.target': '目标工作区',
      'transfer.choose': '选择工作区…',
      'transfer.confirm': '转移',
      'transfer.addWorkspace': '添加工作区…',
      'transfer.noTargets': '没有其他工作区，请先添加一个工作区。',
      'transfer.note': '转移会先导出会话、删除旧会话，再导入目标工作区，最后清理临时 ZIP；只有删除之后的步骤失败时才会保留临时 ZIP。',
      'transfer.activeTitle': '会话仍在运行',
      'transfer.activeDescription': '以下工作仍在进行。需要先停止这些工作，再转移会话：',
      'transfer.runningTitle': '正在转移会话…',
      'transfer.runningLabel': '正在把“{title}”转移到“{workspace}”…',
      'transfer.errorTitle': '转移会话失败',
      'transfer.stopConfirm': '停止并转移',
      'import.title': '导入会话',
      'import.description': '选择一个由“下载 Session 日志”得到的单会话 ZIP，以及接收它的工作区。将保留原 Session ID、标题、历史、子智能体和附件。',
      'import.file': '会话 ZIP',
      'import.chooseFile': '选择 ZIP 文件…',
      'import.replaceFile': '重新选择文件…',
      'import.drop': '把会话 ZIP 拖到这里，或点击按钮选择文件。',
      'import.workspace': '导入到',
      'import.chooseWorkspace': '选择工作区…',
      'import.addWorkspace': '添加工作区…',
      'import.confirm': '导入会话',
      'import.uploading': '正在上传…',
      'import.uploadingIndeterminate': '正在上传会话 ZIP…',
      'import.importing': '正在校验并导入…',
      'import.note': '只支持单会话日志 ZIP；按整个工作区逐个导出的多个 ZIP 需要逐个导入。目标中已有同一会话 ID 时会拒绝，不覆盖。',
      'import.titleBusy': '正在导入会话…',
      'import.errorTitle': '导入会话失败',
      'import.noWorkspaces': '还没有可用的工作区，请先添加一个。',
      'activity.turn': '进行中的一轮对话',
      'activity.subagent': '运行中的子智能体：{names}',
      'activity.job': '后台任务：{names}',
      'activity.schedule': '活动中的定时提醒：{names}',
      'activity.goal': '已武装的 Goal 可能自动继续该会话：{names}',
      'activity.other': '其他工作（{kind}）{names}',
      'toast.deleted': '会话已删除',
      'toast.deletedWorkspace': '已删除 {count} 个会话',
      'toast.imported': '会话已导入',
      'toast.transferred': '已转移到“{workspace}”',
      'toast.actionFailed': '操作未能完成',
      'toast.exportUnavailable': '会话导出功能不可用',
      'toast.exportRootOnly': '只能导出普通会话；子智能体随根会话，侧对话需要单独处理。',
      'toast.cleanupWarnings': '操作已完成，但部分清理报告了警告：{details}',
      'error.invalid-archive': '这不是有效的单会话 DSH Session 日志 ZIP。',
      'error.archive-too-large': '会话 ZIP 过大，无法导入。',
      'error.invalid-session-log': '会话日志校验失败，文件可能损坏或来自不兼容的 DSH 版本。',
      'error.unsupported-session-format': '当前 DSH 版本不支持这个会话日志格式。',
      'error.unsupported-root-session': '子智能体或侧对话不能作为导出/导入或转移的根会话，请选择普通会话。',
      'error.missing-attachment': '会话 ZIP 缺少附件，无法完整导入。',
      'error.invalid-attachment': '无法校验或保存 ZIP 中的某个附件。',
      'error.unsupported-attachment': '会话 ZIP 含有无法导入的附件类型。',
      'error.workspace-not-found': '所选工作区已不存在，请重新选择工作区。',
      'error.workspace-missing-dir': '所选工作区的文件夹不存在，请恢复它或选择其他工作区。',
      'error.session-not-found': '会话不存在，可能已被删除。',
      'error.session-id-conflict': '当前 DSH 已存在同一会话 ID：{sessionIds}。未覆盖任何内容。',
      'error.session-active': '会话仍有正在进行的工作。',
      'error.sessions-active': '仍有一个或多个会话在工作。',
      'error.stop-timeout': '没有在限定时间内停止正在进行的工作，请待其结束后重试。',
      'error.session-in-use': '会话仍被某个运行时占用，无法安全关闭。请重启 DSH 后重试。',
      'error.unsupported-storage': '仅支持在当前 JSONL 会话存储上删除会话。',
      'error.agent-preset-unavailable': '目标 DSH 没有该日志可用的 Agent 预设：{presets}。',
      'error.same-workspace': '这个会话已经属于该工作区。',
      'error.busy': '另一项会话管理操作正在运行，请稍后重试。',
      'error.bad-request': '请求无效。',
      'error.import-unavailable': '缺少必要的 DSH 服务，暂时无法导入。',
      'error.import-attach-failed': '导入的会话无法加入工作区。',
      'error.import-failed': '无法导入这个会话。',
      'error.transfer-import-failed': '旧会话已删除，但导入目标工作区失败。备份 ZIP 已保留在：{path}',
      'error.transfer-changed': '准备转移时会话发生了变化；没有删除任何内容，请重试。',
      'error.transfer-verify-failed': '导入后没有在目标工作区找到该会话。请保留备份 ZIP：{path}',
      'error.transfer-failed': '转移失败。',
      'error.delete-failed': '部分会话文件未能删除。',
      'error.export-unavailable': '内置会话导出服务不可用。',
      'error.not-zip': '请选择 .zip 文件。',
      'error.file-too-large': '这个 ZIP 过大，无法导入（上限 256 MB）。',
      'error.network': '无法把请求发送到 DSH Host。',
      'error.http': 'DSH Host 拒绝了请求。',
      'error.unknown': '发生了未预期的错误。',
      'error.reason': '详情：{reason}',
      'error.backupPath': '备份 ZIP：{path}',
      'error.partialImport': '已写入 {count} 个会话。',
    }

    const ERROR_KEYS = new Set(Object.keys(en).filter(key => key.startsWith('error.')).map(key => key.slice(6)))

    function createStore(initial) {
      let state = initial
      const listeners = new Set()
      return {
        getSnapshot: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        set(next) {
          const value = typeof next === 'function' ? next(state) : next
          if (Object.is(value, state)) return
          state = value
          for (const listener of [...listeners]) listener()
        },
      }
    }

    function formatBytes(bytes) {
      if (!Number.isFinite(bytes) || bytes < 0) return ''
      if (bytes < 1024) return `${bytes} B`
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`
      return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`
    }

    function normalizeError(error) {
      if (error !== null && typeof error === 'object' && typeof error.code === 'string') return error
      return { code: 'unknown', message: error instanceof Error ? error.message : String(error ?? ''), details: {} }
    }

    function errorText(t, error) {
      const normalized = normalizeError(error)
      const details = normalized.details ?? normalized
      const code = normalized.code
      const path = details.backupPath
      if (code === 'transfer-import-failed') {
        let text = t('error.transfer-import-failed', { path: path ?? '' })
        if (normalized.message) text += `\n${t('error.reason', { reason: normalized.message })}`
        if (Array.isArray(details.importedSessionIds) && details.importedSessionIds.length > 0) {
          text += `\n${t('error.partialImport', { count: details.importedSessionIds.length })}`
        }
        return text
      }
      if (ERROR_KEYS.has(code)) {
        let text = t(`error.${code}`, {
          sessionIds: Array.isArray(details.sessionIds) ? details.sessionIds.join(', ') : '',
          presets: Array.isArray(details.presets) ? details.presets.join(', ') : '',
          path: path ?? '',
        })
        if (path !== undefined && code !== 'transfer-verify-failed') text += `\n${t('error.backupPath', { path })}`
        if (Array.isArray(details.importedSessionIds) && details.importedSessionIds.length > 0) {
          text += `\n${t('error.partialImport', { count: details.importedSessionIds.length })}`
        }
        return text
      }
      return normalized.message || t('error.unknown')
    }

    function activityText(t, activity) {
      const names = (activity.items ?? []).map(item => item.label || item.id).join(', ')
      switch (activity.kind) {
        case 'turn': return t('activity.turn')
        case 'subagent': return t('activity.subagent', { names })
        case 'job': return t('activity.job', { names })
        case 'schedule': return t('activity.schedule', { names })
        case 'goal': return t('activity.goal', { names })
        default: return t('activity.other', { kind: activity.kind, names: names === '' ? '' : `: ${names}` })
      }
    }

    function Glyph({ size = 16, children }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, focusable: false,
      }, children)
    }
    function ExportIcon(props) {
      return h(Glyph, props, h('path', { d: 'M12 15V3' }), h('path', { d: 'M8 7l4-4 4 4' }), h('path', { d: 'M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5' }))
    }
    function ImportIcon(props) {
      return h(Glyph, props, h('path', { d: 'M12 3v12' }), h('path', { d: 'M8 11l4 4 4-4' }), h('path', { d: 'M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5' }))
    }
    function TransferIcon(props) {
      return h(Glyph, props, h('path', { d: 'M4 12h15' }), h('path', { d: 'M14 7l5 5-5 5' }), h('path', { d: 'M4 7h3M4 17h3' }))
    }
    function TrashIcon(props) {
      return h(Glyph, props, h('path', { d: 'M4 7h16' }), h('path', { d: 'M9 7V4h6v3' }), h('path', { d: 'M6 7l1 13h10l1-13' }), h('path', { d: 'M10 11v5M14 11v5' }))
    }
    function CloseIcon(props) {
      return h(Glyph, props, h('path', { d: 'M6 6l12 12M18 6L6 18' }))
    }
    function FolderIcon(props) {
      return h(Glyph, props, h('path', { d: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z' }))
    }

    const CSS = `
      .dsm-layer{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:24px;pointer-events:auto;box-sizing:border-box}
      .dsm-mask{position:absolute;inset:0;background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.35));backdrop-filter:var(--dsw-mask-blur,blur(3px));animation:dsm-fade var(--ds-transition-duration,.16s) ease}
      .dsm-dialog{position:relative;z-index:1;display:flex;flex-direction:column;width:min(500px,100%);max-height:100%;overflow:hidden;border-radius:var(--dsw-radius-panel,14px);background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-primary,#1f2328);box-shadow:var(--dsw-elevation-prominent,0 12px 32px rgba(0,0,0,.25));outline:none;animation:dsm-fade var(--ds-transition-duration,.16s) ease}
      .dsm-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:22px 24px 6px}
      .dsm-title{margin:0;font-size:16px;line-height:24px;font-weight:600;color:var(--dsw-alias-label-primary,#1f2328);overflow-wrap:anywhere}
      .dsm-close{flex:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;margin:-2px -6px 0 0;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#666);cursor:pointer}
      .dsm-close:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
      .dsm-close:disabled{opacity:.35;cursor:default}
      .dsm-body{padding:8px 24px 20px;overflow:auto;min-height:0;display:flex;flex-direction:column;gap:14px}
      .dsm-desc{margin:0;color:var(--dsw-alias-label-primary,#1f2328);font-size:14px;line-height:22px;overflow-wrap:anywhere}
      .dsm-note{margin:0;color:var(--dsw-alias-label-secondary,#666);font-size:12px;line-height:19px;overflow-wrap:anywhere}
      .dsm-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:14px 24px 20px;border-top:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.18))}
      .dsm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:34px;padding:6px 14px;border:1px solid transparent;border-radius:8px;font:inherit;font-size:13px;font-weight:500;line-height:20px;cursor:pointer;white-space:nowrap}
      .dsm-btn:disabled{opacity:.45;cursor:default}
      .dsm-btn-secondary{color:var(--dsw-alias-label-primary,#1f2328);background:transparent;border-color:var(--dsw-alias-border-l2,rgba(127,127,127,.35))}
      .dsm-btn-secondary:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
      .dsm-btn-primary{color:var(--dsw-alias-label-primary-foreground,#fff);background:var(--dsw-alias-button-primary-fill,var(--dsw-alias-brand-primary,#0f1115));border-color:var(--dsw-alias-button-primary-fill,var(--dsw-alias-brand-primary,#0f1115))}
      .dsm-btn-primary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover,var(--dsw-alias-button-primary-fill,#0f1115));border-color:var(--dsw-alias-button-primary-hover,var(--dsw-alias-button-primary-fill,#0f1115))}
      .dsm-btn-danger{color:var(--dsw-alias-label-primary-foreground,#fff);background:var(--dsw-alias-state-error-primary,#c0392b);border-color:var(--dsw-alias-state-error-primary,#c0392b)}
      .dsm-btn-danger:hover:not(:disabled){filter:brightness(1.07)}
      .dsm-field{display:flex;flex-direction:column;gap:6px;min-width:0}
      .dsm-label{font-size:13px;font-weight:500;color:var(--dsw-alias-label-primary,#1f2328)}
      .dsm-select{box-sizing:border-box;width:100%;min-height:36px;padding:6px 34px 6px 10px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));border-radius:8px;background:var(--dsw-alias-bg-layer-1,#f7f7f8);color:var(--dsw-alias-label-primary,#1f2328);font:inherit;font-size:13px}
      .dsm-select:disabled{opacity:.55}
      .dsm-file{display:flex;align-items:center;gap:10px;min-width:0}
      .dsm-file-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;color:var(--dsw-alias-label-primary,#1f2328)}
      .dsm-file-meta{flex:none;font-size:12px;color:var(--dsw-alias-label-secondary,#666)}
      .dsm-drop{display:flex;flex-direction:column;align-items:flex-start;gap:10px;padding:14px;border:1px dashed var(--dsw-alias-border-l2,rgba(127,127,127,.35));border-radius:10px;background:var(--dsw-alias-bg-layer-1,#f7f7f8);color:var(--dsw-alias-label-secondary,#666);font-size:13px;line-height:19px;outline:none}
      .dsm-drop:focus-visible{box-shadow:0 0 0 2px var(--dsw-alias-brand-primary,#2563eb)}
      .dsm-link-btn{display:inline-flex;align-items:center;align-self:flex-start;gap:4px;padding:2px 0;border:0;background:transparent;color:var(--dsw-alias-brand-primary,#2563eb);font:inherit;font-size:12px;cursor:pointer}
      .dsm-link-btn:hover:not(:disabled){text-decoration:underline}
      .dsm-link-btn:disabled{opacity:.45;cursor:default}
      .dsm-error{padding:10px 12px;border:1px solid var(--dsw-alias-state-error-primary,#c0392b);border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#c0392b) 8%,transparent);color:var(--dsw-alias-label-primary,#1f2328);font-size:13px;line-height:20px;white-space:pre-wrap;overflow-wrap:anywhere}
      .dsm-activity-list{margin:0;padding-left:20px;color:var(--dsw-alias-label-primary,#1f2328);font-size:13px;line-height:22px}
      .dsm-active-group{display:flex;flex-direction:column;gap:4px;padding:8px 10px;border-radius:8px;background:var(--dsw-alias-bg-layer-1,#f7f7f8)}
      .dsm-active-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary,#1f2328);overflow-wrap:anywhere}
      .dsm-progress-wrap{display:flex;flex-direction:column;gap:8px;padding:4px 0}
      .dsm-progress-text{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#666);overflow-wrap:anywhere}
      .dsm-progress{height:4px;overflow:hidden;border-radius:999px;background:var(--dsw-alias-border-l1,rgba(127,127,127,.18))}
      .dsm-progress-bar{height:100%;border-radius:999px;background:var(--dsw-alias-brand-primary,#2563eb);animation:dsm-indeterminate 1.25s ease-in-out infinite}
      .dsm-progress-bar.dsm-determinate{animation:none;transition:width .12s linear}
      .dsm-header-import{flex:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-secondary,#666);cursor:pointer}
      .dsm-header-import:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
      .dsm-header-import:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-brand-primary,#2563eb));outline-offset:-2px}
      [class*="headerActions"]:not([class*="headerActionsHidden"]):has(> .dsm-header-import){max-width:92px}
      .dsm-drop-outline{position:fixed;z-index:900;pointer-events:none;border:2px solid var(--dsw-alias-brand-primary,#2563eb);border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-brand-primary,#2563eb) 12%,transparent);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary,#2563eb) 15%,transparent);transition:top .08s ease,left .08s ease,width .08s ease,height .08s ease}
      @keyframes dsm-indeterminate{0%{transform:translateX(-110%);width:36%}55%{width:55%}100%{transform:translateX(290%);width:36%}}
      @keyframes dsm-fade{from{opacity:0}to{opacity:1}}
      @media (prefers-reduced-motion:reduce){.dsm-mask,.dsm-dialog{animation:none}.dsm-progress-bar{animation:none;width:45%}.dsm-drop-outline{transition:none}}
    `

    function Button({ variant = 'secondary', autofocus = false, className = '', ...props }) {
      return h('button', {
        type: 'button',
        ...props,
        className: `dsm-btn dsm-btn-${variant}${className === '' ? '' : ` ${className}`}`,
        ...(autofocus ? { 'data-dsm-autofocus': '' } : {}),
      })
    }

    function Modal({ t, title, busy, onClose, children, footer }) {
      const dialogRef = React.useRef(null)
      const closeRef = React.useRef(onClose)
      const busyRef = React.useRef(busy)
      closeRef.current = onClose
      busyRef.current = busy
      React.useEffect(() => {
        const element = dialogRef.current
        const previous = document.activeElement
        const focusableSelector = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
        const first = element?.querySelector('[data-dsm-autofocus]') ?? element?.querySelector(focusableSelector) ?? element
        first?.focus?.({ preventScroll: true })
        const onKeyDown = (event) => {
          if (event.defaultPrevented || event.isComposing) return
          if (event.key === 'Escape' && !event.shiftKey) {
            if (!busyRef.current) {
              event.preventDefault()
              closeRef.current()
            }
            return
          }
          if (event.key !== 'Tab' || element === null) return
          const items = [...element.querySelectorAll(focusableSelector)].filter(item => !item.closest('[hidden], [inert]'))
          if (items.length === 0) {
            event.preventDefault()
            element.focus()
            return
          }
          const firstItem = items[0]
          const lastItem = items.at(-1)
          if (!element.contains(document.activeElement)) {
            event.preventDefault()
            firstItem.focus()
          } else if (event.shiftKey && document.activeElement === firstItem) {
            event.preventDefault()
            lastItem.focus()
          } else if (!event.shiftKey && document.activeElement === lastItem) {
            event.preventDefault()
            firstItem.focus()
          }
        }
        document.addEventListener('keydown', onKeyDown)
        return () => {
          document.removeEventListener('keydown', onKeyDown)
          if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
        }
      }, [])
      React.useEffect(() => {
        if (busy) return
        const element = dialogRef.current
        if (element === null || element.contains(document.activeElement)) return
        const target = element.querySelector('[data-dsm-autofocus]')
          ?? element.querySelector('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])')
          ?? element
        target?.focus?.({ preventScroll: true })
      }, [title, busy])
      return ReactDOM.createPortal(
        h('div', { className: 'dsm-layer', role: 'presentation' },
          h('div', {
            className: 'dsm-mask', 'aria-hidden': true,
            onClick: () => { if (!busyRef.current) closeRef.current() },
          }),
          h('div', {
            ref: dialogRef, className: 'dsm-dialog', role: 'dialog', 'aria-modal': 'true',
            'aria-label': title, tabIndex: -1,
          },
            h('div', { className: 'dsm-head' },
              h('h2', { className: 'dsm-title' }, title),
              h('button', {
                type: 'button', className: 'dsm-close', 'aria-label': t('dialog.close'),
                disabled: busy, onClick: () => { if (!busyRef.current) closeRef.current() },
              }, h(CloseIcon, { size: 15 })),
            ),
            h('div', { className: 'dsm-body' }, children),
            footer !== null && footer !== undefined && footer.length > 0 && h('div', { className: 'dsm-foot' }, ...footer),
          ),
        ),
        document.body,
      )
    }

    function Progress({ label, fraction }) {
      const known = typeof fraction === 'number' && Number.isFinite(fraction)
      const percent = known ? Math.max(0, Math.min(100, Math.round(fraction * 100))) : undefined
      return h('div', { className: 'dsm-progress-wrap', role: 'status', 'aria-live': 'polite' },
        label ? h('div', { className: 'dsm-progress-text' }, label) : null,
        h('div', {
          className: 'dsm-progress', role: 'progressbar',
          'aria-label': label ?? 'Progress', 'aria-valuemin': 0, 'aria-valuemax': 100,
          ...(known ? { 'aria-valuenow': percent } : {}),
        }, h('div', {
          className: `dsm-progress-bar${known ? ' dsm-determinate' : ''}`,
          style: known ? { width: `${percent}%` } : undefined,
        })),
      )
    }

    function ErrorBox({ t, error }) {
      if (error === null || error === undefined) return null
      return h('div', { className: 'dsm-error', role: 'alert' }, errorText(t, error))
    }

    function ActivityList({ t, activity }) {
      if (!Array.isArray(activity) || activity.length === 0) return null
      return h('ul', { className: 'dsm-activity-list' },
        ...activity.map((item, index) => h('li', { key: `${item.kind}-${index}` }, activityText(t, item))),
      )
    }

    function ActiveSessions({ t, sessions, entries }) {
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
        ...entries.map((entry) => {
          const row = sessions?.[entry.sessionId]
          const title = row?.title || row?.displayTitle || entry.sessionId
          return h('div', { key: entry.sessionId, className: 'dsm-active-group' },
            h('div', { className: 'dsm-active-title' }, title),
            h(ActivityList, { t, activity: entry.activity }),
          )
        }),
      )
    }

    function DeleteSessionDialog({ dialog, t, actions }) {
      const title = dialog.displayTitle || t('common.untitled')
      const step = dialog.step
      const modalTitle = step === 'active'
        ? t('deleteSession.activeTitle')
        : step === 'running'
          ? t('deleteSession.runningTitle')
          : step === 'error'
            ? t('deleteSession.errorTitle')
            : t('deleteSession.title')
      const busy = dialog.busy === true
      let footer = []
      if (step === 'confirm') {
        footer = [
          h(Button, { key: 'cancel', autofocus: true, onClick: actions.closeDialog }, t('dialog.cancel')),
          h(Button, { key: 'delete', variant: 'danger', onClick: () => actions.submitDeleteSession(false) }, t('deleteSession.confirm')),
        ]
      } else if (step === 'active') {
        footer = [
          h(Button, { key: 'cancel', autofocus: true, onClick: actions.closeDialog }, t('dialog.cancel')),
          h(Button, { key: 'stop', variant: 'danger', onClick: () => actions.submitDeleteSession(true) }, t('deleteSession.stopConfirm')),
        ]
      } else if (step === 'error') {
        footer = [h(Button, { key: 'close', autofocus: true, onClick: actions.closeDialog }, t('dialog.closeAction'))]
      }
      return h(Modal, { t, title: modalTitle, busy, onClose: actions.closeDialog, footer },
        step === 'confirm' && h('p', { className: 'dsm-desc' }, t('deleteSession.description', { title })),
        step === 'active' && h(React.Fragment, null,
          h('p', { className: 'dsm-desc' }, t('deleteSession.activeDescription')),
          h(ActivityList, { t, activity: dialog.activity ?? [] }),
        ),
        step === 'running' && h(Progress, { label: t('deleteSession.runningLabel', { title }) }),
        dialog.error !== null && dialog.error !== undefined && h(ErrorBox, { t, error: dialog.error }),
      )
    }

    function DeleteWorkspaceDialog({ dialog, t, actions, sessions }) {
      const count = dialog.count ?? 0
      const archaic = dialog.archivedCount ?? 0
      const workspaceTitle = dialog.workspaceTitle || t('common.untitledWorkspace')
      const step = dialog.step
      const modalTitle = step === 'active'
        ? t('deleteWorkspace.activeTitle')
        : step === 'running'
          ? t('deleteWorkspace.runningTitle')
          : step === 'error'
            ? t('deleteWorkspace.errorTitle')
            : t('deleteWorkspace.title')
      let footer = []
      if (step === 'confirm') {
        footer = [
          h(Button, { key: 'cancel', autofocus: true, onClick: actions.closeDialog }, t('dialog.cancel')),
          h(Button, { key: 'delete', variant: 'danger', onClick: () => actions.submitDeleteWorkspace(false) }, t('deleteWorkspace.confirm')),
        ]
      } else if (step === 'active') {
        footer = [
          h(Button, { key: 'cancel', autofocus: true, onClick: actions.closeDialog }, t('dialog.cancel')),
          h(Button, { key: 'stop', variant: 'danger', onClick: () => actions.submitDeleteWorkspace(true) }, t('deleteWorkspace.stopConfirm')),
        ]
      } else if (step === 'error') {
        footer = [h(Button, { key: 'close', autofocus: true, onClick: actions.closeDialog }, t('dialog.closeAction'))]
      }
      return h(Modal, { t, title: modalTitle, busy: dialog.busy === true, onClose: actions.closeDialog, footer },
        step === 'confirm' && h('p', { className: 'dsm-desc' }, t('deleteWorkspace.description', { workspace: workspaceTitle, count, archived: archaic })),
        step === 'active' && h(React.Fragment, null,
          h('p', { className: 'dsm-desc' }, t('deleteWorkspace.activeDescription')),
          h(ActiveSessions, { t, sessions, entries: dialog.sessions ?? [] }),
        ),
        step === 'running' && h(Progress, { label: t('deleteWorkspace.runningLabel', { workspace: workspaceTitle }) }),
        step === 'error' && h(ErrorBox, { t, error: dialog.error }),
      )
    }

    function WorkspacePicker({ t, label, value, options, disabled, onChange, id }) {
      return h('div', { className: 'dsm-field' },
        h('label', { className: 'dsm-label', htmlFor: id }, label),
        h('select', {
          id, className: 'dsm-select', value: value ?? '', disabled,
          onChange: event => onChange(event.target.value || null),
        },
          h('option', { value: '' }, t('transfer.choose')),
          ...options.map(item => h('option', { key: item.workspaceId, value: item.workspaceId }, item.title || item.path || t('common.untitledWorkspace'))),
        ),
      )
    }

    function TransferDialog({ dialog, t, actions, workspaces }) {
      const title = dialog.displayTitle || t('common.untitled')
      const step = dialog.step
      const sourceId = dialog.sourceWorkspaceId ?? null
      const options = workspaces.filter(item => item.workspaceId !== sourceId)
      const targetId = options.some(item => item.workspaceId === dialog.targetWorkspaceId) ? dialog.targetWorkspaceId : ''
      const targetTitle = options.find(item => item.workspaceId === targetId)?.title || ''
      const modalTitle = step === 'active'
        ? t('transfer.activeTitle')
        : step === 'running'
          ? t('transfer.runningTitle')
          : step === 'error'
            ? t('transfer.errorTitle')
            : t('transfer.title', { title })
      let footer = []
      if (step === 'confirm') {
        footer = [
          h(Button, { key: 'cancel', autofocus: true, onClick: actions.closeDialog }, t('dialog.cancel')),
          h(Button, {
            key: 'transfer', variant: 'primary', disabled: targetId === '' || dialog.busy === true,
            onClick: () => actions.submitTransfer(false),
          }, t('transfer.confirm')),
        ]
      } else if (step === 'active') {
        footer = [
          h(Button, { key: 'cancel', autofocus: true, onClick: actions.closeDialog }, t('dialog.cancel')),
          h(Button, {
            key: 'stop', variant: 'danger', disabled: targetId === '',
            onClick: () => actions.submitTransfer(true),
          }, t('transfer.stopConfirm')),
        ]
      } else if (step === 'error') {
        footer = [h(Button, { key: 'close', autofocus: true, onClick: actions.closeDialog }, t('dialog.closeAction'))]
      }
      return h(Modal, { t, title: modalTitle, busy: dialog.busy === true, onClose: actions.closeDialog, footer },
        step === 'confirm' && h(React.Fragment, null,
          h('p', { className: 'dsm-desc' }, t('transfer.description')),
          options.length === 0
            ? h('p', { className: 'dsm-desc' }, t('transfer.noTargets'))
            : h(WorkspacePicker, {
                t, id: 'dsm-transfer-workspace', label: t('transfer.target'), value: targetId,
                options, disabled: dialog.busy === true,
                onChange: value => actions.setDialogField('targetWorkspaceId', value),
              }),
          h(Button, {
            className: 'dsm-link-btn', disabled: dialog.busy === true,
            style: { padding: '2px 0', border: 0, background: 'transparent', color: 'var(--dsw-alias-brand-primary)' },
            onClick: () => actions.addWorkspaceForDialog(),
          }, `+ ${t('transfer.addWorkspace')}`),
          h('p', { className: 'dsm-note' }, t('transfer.note')),
        ),
        step === 'active' && h(React.Fragment, null,
          h('p', { className: 'dsm-desc' }, t('transfer.activeDescription')),
          h(ActivityList, { t, activity: dialog.activity ?? [] }),
        ),
        step === 'running' && h(Progress, { label: t('transfer.runningLabel', { title, workspace: targetTitle || t('common.untitledWorkspace') }) }),
        step === 'error' && h(ErrorBox, { t, error: dialog.error }),
      )
    }

    function ImportDialog({ dialog, t, actions, workspaces }) {
      const inputRef = React.useRef(null)
      const inputId = React.useId()
      const step = dialog.step
      const busy = dialog.busy === true
      const file = dialog.file ?? null
      const workspaceValue = workspaces.some(item => item.workspaceId === dialog.workspaceId) ? dialog.workspaceId : ''
      const title = step === 'running' ? t('import.titleBusy') : step === 'error' ? t('import.errorTitle') : t('import.title')
      const pick = () => { if (!busy) inputRef.current?.click() }
      const onFileChange = (event) => {
        const picked = event.target.files?.[0]
        event.target.value = ''
        if (picked !== undefined) actions.setImportFile(picked)
      }
      const onDrop = (event) => {
        if (busy) return
        event.preventDefault()
        event.stopPropagation()
        const picked = event.dataTransfer?.files?.[0]
        if (picked !== undefined) actions.setImportFile(picked)
      }
      const onDragOver = (event) => {
        if (busy) return
        event.preventDefault()
        event.stopPropagation()
        if (event.dataTransfer !== null) event.dataTransfer.dropEffect = 'copy'
      }
      const footer = step === 'running'
        ? []
        : [
            h(Button, { key: 'cancel', autofocus: true, disabled: busy, onClick: actions.closeDialog }, t('dialog.cancel')),
            h(Button, {
              key: 'import', variant: 'primary', disabled: busy || file === null || workspaceValue === '',
              onClick: () => actions.submitImport(),
            }, t('import.confirm')),
          ]
      return h(Modal, { t, title, busy, onClose: actions.closeDialog, footer },
        h('p', { className: 'dsm-desc' }, t('import.description')),
        step === 'running' && h(Progress, {
          label: dialog.phase === 'importing' ? t('import.importing') : dialog.progressFraction !== null && dialog.progressFraction !== undefined
            ? `${t('import.uploading')} ${Math.round(dialog.progressFraction * 100)}%`
            : t('import.uploadingIndeterminate'),
          fraction: dialog.phase === 'importing' ? undefined : dialog.progressFraction ?? undefined,
        }),
        step !== 'running' && h('div', { className: 'dsm-field' },
          h('span', { className: 'dsm-label' }, t('import.file')),
          h('input', {
            ref: inputRef, id: inputId, type: 'file', accept: '.zip,application/zip',
            style: { display: 'none' }, onChange: onFileChange, disabled: busy,
          }),
          h('div', {
            className: 'dsm-drop', role: 'button', tabIndex: busy ? -1 : 0,
            onClick: pick,
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                pick()
              }
            },
            onDragOver, onDrop,
          },
            file === null
              ? h(React.Fragment, null,
                  h('span', null, t('import.drop')),
                  h(Button, { autofocus: true, disabled: busy, onClick: (event) => { event.stopPropagation(); pick() } }, t('import.chooseFile')),
                )
              : h(React.Fragment, null,
                  h('div', { className: 'dsm-file', onClick: (event) => event.stopPropagation() },
                    h('span', { className: 'dsm-file-name', title: file.name }, file.name),
                    h('span', { className: 'dsm-file-meta' }, formatBytes(file.size)),
                  ),
                  h(Button, { disabled: busy, onClick: (event) => { event.stopPropagation(); pick() } }, t('import.replaceFile')),
                ),
          ),
        ),
        step !== 'running' && h('div', { className: 'dsm-field' },
          h('label', { className: 'dsm-label', htmlFor: 'dsm-import-workspace' }, t('import.workspace')),
          workspaces.length === 0
            ? h('p', { className: 'dsm-desc' }, t('import.noWorkspaces'))
            : h('select', {
                id: 'dsm-import-workspace', className: 'dsm-select', value: workspaceValue,
                disabled: busy,
                onChange: event => actions.setDialogField('workspaceId', event.target.value || null),
              },
                h('option', { value: '' }, t('import.chooseWorkspace')),
                ...workspaces.map(item => h('option', { key: item.workspaceId, value: item.workspaceId }, item.title || item.path || t('common.untitledWorkspace'))),
              ),
          h('button', {
            type: 'button', className: 'dsm-link-btn', disabled: busy,
            onClick: () => actions.addWorkspaceForDialog(),
          }, `+ ${t('import.addWorkspace')}`),
          h('p', { className: 'dsm-note' }, t('import.note')),
        ),
        dialog.error !== null && dialog.error !== undefined && h(ErrorBox, { t, error: dialog.error }),
      )
    }

    function DialogSwitch({ dialog, t, actions, workspaces, sessions }) {
      if (dialog === null) return null
      switch (dialog.kind) {
        case 'delete-session': return h(DeleteSessionDialog, { dialog, t, actions })
        case 'delete-workspace': return h(DeleteWorkspaceDialog, { dialog, t, actions, sessions })
        case 'transfer': return h(TransferDialog, { dialog, t, actions, workspaces })
        case 'import': return h(ImportDialog, { dialog, t, actions, workspaces })
        default: return null
      }
    }

    function Overlay({ t, useSessionManager, useWorkspaces, useSessions, actions }) {
      const state = useSessionManager(snapshot => snapshot)
      const workspaceSnapshot = useWorkspaces(snapshot => snapshot)
      const sessions = useSessions(snapshot => snapshot.byId)
      const drag = state.drag
      const highlight = drag?.rect === null || drag?.rect === undefined
        ? null
        : ReactDOM.createPortal(h('div', {
            className: 'dsm-drop-outline',
            style: {
              top: `${drag.rect.top}px`, left: `${drag.rect.left}px`,
              width: `${drag.rect.width}px`, height: `${drag.rect.height}px`,
            },
          }), document.body)
      const dialog = state.dialog
      if (dialog === null) return highlight
      return h(React.Fragment, null,
        highlight,
        h(DialogSwitch, { dialog, t, actions, workspaces: workspaceSnapshot.items ?? [], sessions }),
      )
    }

    return {
      inject: ['slots', 'locale', 'contextMenus', 'sessions', 'workspaces', 'uiWorkspace', 'sessionLogDownload'],
      apply(ctx) {
        const store = createStore({ dialog: null, drag: null })
        const translate = () => ctx.locale.bind(NS)

        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'session-manager: locale')
        ctx.effect(() => {
          const element = document.createElement('style')
          element.dataset.sessionManager = 'true'
          element.textContent = CSS
          document.head.appendChild(element)
          return () => { element.remove() }
        }, 'session-manager: styles')

        function notify(text, success = true, action) {
          const menus = ctx.get('contextMenus')
          try {
            if (menus !== undefined && typeof menus.notify === 'function') {
              menus.notify(
                text,
                success,
                action === undefined
                  ? undefined
                  : { label: action.label, run: action.run, failureLabel: action.failureLabel ?? translate()('toast.actionFailed') },
              )
            } else {
              console[success ? 'log' : 'error'](`[session-manager] ${text}`)
            }
          } catch (error) {
            console.error('[session-manager] toast failed', error)
          }
        }

        function failureFromPayload(payload, status) {
          const source = payload !== null && typeof payload === 'object' ? payload.error : undefined
          if (source !== null && typeof source === 'object') {
            return {
              ...source,
              code: typeof source.code === 'string' ? source.code : 'http',
              message: typeof source.message === 'string' ? source.message : `HTTP ${status}`,
            }
          }
          return { code: 'http', message: `HTTP ${status}`, details: { status } }
        }

        async function parseJsonResponse(response) {
          let payload
          try {
            payload = await response.json()
          } catch {
            payload = undefined
          }
          if (!response.ok || payload?.ok !== true) throw failureFromPayload(payload, response.status)
          return payload
        }

        async function requestJson(route, body) {
          const url = new URL(route, document.baseURI).href
          const init = {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          }
          const carrier = globalThis.__DSH_TRANSPORT__?.fetch
          let response
          try {
            response = typeof carrier === 'function' ? await carrier(url, init) : await fetch(url, init)
          } catch (error) {
            throw { code: 'network', message: error instanceof Error ? error.message : String(error), details: {} }
          }
          return await parseJsonResponse(response)
        }

        function uploadZip(file, workspaceId, onStage) {
          const query = new URLSearchParams({ workspaceId }).toString()
          const url = new URL(`${ROUTES.import}?${query}`, document.baseURI).href
          const carrier = globalThis.__DSH_TRANSPORT__?.fetch
          if (typeof carrier === 'function') {
            onStage('uploading', null)
            return (async () => {
              let response
              try {
                response = await carrier(url, {
                  method: 'POST',
                  headers: { 'content-type': 'application/octet-stream' },
                  body: file,
                })
              } catch (error) {
                throw { code: 'network', message: error instanceof Error ? error.message : String(error), details: {} }
              }
              return await parseJsonResponse(response)
            })()
          }
          return new Promise((resolvePromise, rejectPromise) => {
            const xhr = new XMLHttpRequest()
            xhr.open('POST', url)
            xhr.setRequestHeader('content-type', 'application/octet-stream')
            xhr.upload.onprogress = (event) => {
              if (event.lengthComputable && event.total > 0) onStage('uploading', event.loaded / event.total)
            }
            xhr.upload.onload = () => { onStage('importing', null) }
            xhr.onload = () => {
              let payload
              try {
                payload = JSON.parse(xhr.responseText)
              } catch {
                payload = undefined
              }
              if (xhr.status === 200 && payload?.ok === true) resolvePromise(payload)
              else rejectPromise(failureFromPayload(payload, xhr.status))
            }
            xhr.onerror = () => rejectPromise({ code: 'network', message: 'the upload connection failed', details: {} })
            xhr.onabort = () => rejectPromise({ code: 'network', message: 'the upload was cancelled', details: {} })
            xhr.send(file)
          })
        }

        function workspaceViewOf(workspaceId) {
          return ctx.workspaces.list.getSnapshot().items.find(item => item.workspaceId === workspaceId)
        }

        function workspaceOfSession(sessionId) {
          return ctx.workspaces.list.getSnapshot().items.find(item => item.sessionIds.some(id => String(id) === String(sessionId)))
        }

        function sessionSummary(sessionId) {
          return ctx.sessions.list.getSnapshot().byId?.[sessionId]
        }

        function sessionLabel(sessionId, fallback) {
          const summary = sessionSummary(sessionId)
          return summary?.title || fallback || summary?.displayTitle || translate()('common.untitled')
        }

        function workspaceLabel(workspace) {
          return workspace?.title || workspace?.path || translate()('common.untitledWorkspace')
        }

        function currentSessionId() {
          const byId = ctx.sessions.list.getSnapshot().byId ?? {}
          for (const summary of Object.values(byId)) {
            if ((summary.retainedBy?.mainView ?? 0) > 0) return String(summary.id)
          }
          return undefined
        }

        function rootSessionIdOf(sessionId) {
          const byId = ctx.sessions.list.getSnapshot().byId ?? {}
          let current = byId[sessionId]
          const seen = new Set()
          while (current !== undefined && (current.origin === 'subagent' || current.origin === 'side') && current.parentId !== undefined) {
            if (seen.has(String(current.id))) break
            seen.add(String(current.id))
            current = byId[current.parentId]
          }
          return current === undefined ? String(sessionId) : String(current.id)
        }

        function workspaceOfSessionOrRoot(sessionId) {
          return workspaceOfSession(sessionId) ?? workspaceOfSession(rootSessionIdOf(sessionId))
        }

        function isCurrentSessionOrRoot(sessionId) {
          const current = currentSessionId()
          if (current === undefined) return false
          return current === String(sessionId) || rootSessionIdOf(current) === String(sessionId)
        }

        function warningText(t, warnings) {
          const items = Array.isArray(warnings)
            ? warnings.filter(item => typeof item === 'string' && item.trim() !== '')
            : []
          if (items.length === 0) return null
          const shown = items.slice(0, 3).join('; ')
          const more = items.length > 3 ? ` (+${items.length - 3})` : ''
          return t('toast.cleanupWarnings', { details: `${shown}${more}` })
        }

        async function refreshSessions(expected = {}) {
          const present = expected.present ?? []
          const absent = expected.absent ?? []
          for (let attempt = 0; attempt < 3; attempt += 1) {
            try {
              await ctx.sessions.refresh()
            } catch (error) {
              console.error('[session-manager] could not refresh sessions', error)
              if (attempt === 0) {
                try { ctx.logger?.warn?.('session-manager: session list refresh failed', error) } catch { /* logging only */ }
              }
            }
            const list = ctx.sessions.list.getSnapshot()
            const byId = list.byId ?? {}
            if (present.every(id => byId[id] !== undefined) && absent.every(id => byId[id] === undefined)) return
            if (attempt < 2) await new Promise(resolve => setTimeout(resolve, attempt === 0 ? 120 : 300))
          }
        }

        async function waitForWorkspaceMember(workspaceId, sessionId, present = true, timeoutMs = 1500) {
          const deadline = Date.now() + timeoutMs
          while (Date.now() < deadline) {
            const workspace = workspaceViewOf(workspaceId)
            const member = workspace?.sessionIds?.some(id => String(id) === String(sessionId)) ?? false
            if (member === present) return
            await new Promise(resolve => setTimeout(resolve, 50))
          }
        }

        async function leaveDeletedSession(workspaceId) {
          try {
            if (workspaceId !== null && workspaceId !== undefined) await ctx.uiWorkspace.openWorkspace(workspaceId)
            else ctx.uiWorkspace.startSession()
          } catch (error) {
            console.error('[session-manager] could not leave the deleted session', error)
            try {
              ctx.uiWorkspace.startSession()
            } catch {
              // The list refresh has already removed the session; navigation is best-effort.
            }
          }
        }

        function patchDialog(expectedKind, patch) {
          const state = store.getSnapshot()
          const dialog = state.dialog
          if (dialog === null || dialog.kind !== expectedKind) return
          store.set({ ...state, dialog: { ...dialog, ...patch } })
        }

        function closeDialog() {
          const state = store.getSnapshot()
          if (state.dialog === null) return
          if (state.dialog.busy === true) return
          store.set({ ...state, dialog: null })
        }

        const actions = {
          closeDialog,

          exportSession(sessionId) {
            const t = translate()
            const summary = sessionSummary(sessionId)
            if (summary?.origin === 'subagent' || summary?.origin === 'side') {
              notify(t('toast.exportRootOnly'), false)
              return
            }
            const service = ctx.get('sessionLogDownload')
            if (service === undefined || typeof service.download !== 'function') {
              notify(t('toast.exportUnavailable'), false)
              return
            }
            return service.download(sessionId)
          },

          openImport(workspaceId) {
            const state = store.getSnapshot()
            store.set({
              ...state,
              drag: null,
              dialog: {
                kind: 'import',
                workspaceId: typeof workspaceId === 'string' ? workspaceId : null,
                file: null,
                step: 'confirm',
                busy: false,
                error: null,
                phase: null,
                progressFraction: null,
              },
            })
          },

          openDeleteSession(sessionId, displayTitle) {
            const state = store.getSnapshot()
            const workspace = workspaceOfSessionOrRoot(sessionId)
            store.set({
              ...state,
              drag: null,
              dialog: {
                kind: 'delete-session',
                sessionId: String(sessionId),
                displayTitle: sessionLabel(sessionId, displayTitle),
                workspaceId: workspace?.workspaceId ?? null,
                wasCurrent: isCurrentSessionOrRoot(sessionId),
                step: 'confirm',
                busy: false,
                error: null,
                activity: [],
              },
            })
          },

          openDeleteWorkspace(target) {
            const snapshot = ctx.workspaces.list.getSnapshot()
            const workspace = snapshot.items.find(item => item.workspaceId === target.workspaceId)
            if (workspace === undefined) return
            const rootIds = workspace.sessionIds.map(String)
            const archived = new Set(snapshot.archivedSessionIds.map(String))
            const current = currentSessionId()
            store.set({
              ...store.getSnapshot(),
              drag: null,
              dialog: {
                kind: 'delete-workspace',
                workspaceId: workspace.workspaceId,
                workspaceTitle: target.displayTitle || workspaceLabel(workspace),
                rootIds,
                count: rootIds.length,
                archivedCount: rootIds.filter(id => archived.has(id)).length,
                wasCurrent: current !== undefined && rootIds.includes(rootSessionIdOf(current)),
                step: 'confirm',
                busy: false,
                error: null,
                sessions: [],
              },
            })
          },

          openTransfer(sessionId, displayTitle, targetWorkspaceId) {
            const state = store.getSnapshot()
            const workspace = workspaceOfSession(sessionId)
            const sourceWorkspaceId = workspace?.workspaceId ?? null
            const target = targetWorkspaceId !== undefined && targetWorkspaceId !== sourceWorkspaceId
              && workspaceViewOf(targetWorkspaceId) !== undefined
              ? targetWorkspaceId
              : null
            const current = currentSessionId()
            store.set({
              ...state,
              drag: null,
              dialog: {
                kind: 'transfer',
                sessionId: String(sessionId),
                displayTitle: sessionLabel(sessionId, displayTitle),
                sourceWorkspaceId,
                targetWorkspaceId: target,
                wasCurrent: current !== undefined && rootSessionIdOf(current) === String(sessionId),
                step: 'confirm',
                busy: false,
                error: null,
                activity: [],
              },
            })
          },

          setDialogField(field, value) {
            const state = store.getSnapshot()
            const dialog = state.dialog
            if (dialog === null || dialog.busy === true) return
            if (field !== 'targetWorkspaceId' && field !== 'workspaceId') return
            store.set({ ...state, dialog: { ...dialog, [field]: value, error: null } })
          },

          setImportFile(file) {
            const state = store.getSnapshot()
            const dialog = state.dialog
            if (dialog === null || dialog.kind !== 'import' || dialog.busy === true) return
            if (file === null || file === undefined) {
              store.set({ ...state, dialog: { ...dialog, file: null, error: null } })
              return
            }
            if (!/\.zip$/i.test(file.name)) {
              store.set({ ...state, dialog: { ...dialog, file: null, error: { code: 'not-zip', message: 'not a ZIP file', details: {} } } })
              return
            }
            if (file.size > MAX_UPLOAD_BYTES) {
              store.set({ ...state, dialog: { ...dialog, file: null, error: { code: 'file-too-large', message: 'session ZIP is too large', details: { maxUploadBytes: MAX_UPLOAD_BYTES } } } })
              return
            }
            store.set({ ...state, dialog: { ...dialog, file, error: null } })
          },

          async addWorkspaceForDialog() {
            const state = store.getSnapshot()
            const dialog = state.dialog
            if (dialog === null || dialog.busy === true) return
            if (dialog.kind !== 'import' && dialog.kind !== 'transfer') return
            const t = translate()
            try {
              const path = await ctx.uiWorkspace.pickDirectory()
              if (path === null || path === undefined) return
              const workspace = await ctx.workspaces.create({ path })
              const latest = store.getSnapshot()
              const current = latest.dialog
              if (current === null || current.kind !== dialog.kind) return
              store.set({
                ...latest,
                dialog: {
                  ...current,
                  ...(current.kind === 'transfer'
                    ? { targetWorkspaceId: workspace.workspaceId }
                    : { workspaceId: workspace.workspaceId }),
                  error: null,
                },
              })
            } catch (error) {
              notify(error instanceof Error ? error.message : String(error), false)
            }
          },

          async submitDeleteSession(stopActivity) {
            const state = store.getSnapshot()
            const dialog = state.dialog
            if (dialog === null || dialog.kind !== 'delete-session' || dialog.busy === true) return
            const t = translate()
            const wasCurrent = isCurrentSessionOrRoot(dialog.sessionId)
            patchDialog('delete-session', { step: 'running', busy: true, error: null, activity: [] })
            try {
              const result = await requestJson(ROUTES.deleteSession, { sessionId: dialog.sessionId, stopActivity: stopActivity === true })
              await refreshSessions({ absent: [dialog.sessionId] })
              if (dialog.workspaceId !== null && dialog.workspaceId !== undefined) {
                await waitForWorkspaceMember(dialog.workspaceId, dialog.sessionId, false)
              }
              if (wasCurrent) await leaveDeletedSession(dialog.workspaceId)
              store.set({ ...store.getSnapshot(), dialog: null, drag: null })
              const warning = warningText(t, result.warnings)
              notify(warning ?? t('toast.deleted'), warning === null)
            } catch (raw) {
              const error = normalizeError(raw)
              if (error.code === 'session-active' && stopActivity !== true) {
                patchDialog('delete-session', {
                  step: 'active', busy: false, error: null,
                  activity: Array.isArray(error.activity) ? error.activity : [],
                })
                return
              }
              patchDialog('delete-session', { step: 'error', busy: false, error })
            }
          },

          async submitDeleteWorkspace(stopActivity) {
            const state = store.getSnapshot()
            const dialog = state.dialog
            if (dialog === null || dialog.kind !== 'delete-workspace' || dialog.busy === true) return
            const t = translate()
            const current = currentSessionId()
            const wasCurrent = current !== undefined && dialog.rootIds.includes(rootSessionIdOf(current))
            patchDialog('delete-workspace', { step: 'running', busy: true, error: null, sessions: [] })
            try {
              const result = await requestJson(ROUTES.deleteWorkspaceSessions, {
                workspaceId: dialog.workspaceId, stopActivity: stopActivity === true,
              })
              await refreshSessions({ absent: dialog.rootIds })
              await Promise.all(dialog.rootIds.map(id => waitForWorkspaceMember(dialog.workspaceId, id, false)))
              if (wasCurrent) await leaveDeletedSession(dialog.workspaceId)
              store.set({ ...store.getSnapshot(), dialog: null, drag: null })
              const warning = warningText(t, result.warnings)
              notify(warning ?? t('toast.deletedWorkspace', { count: result.deletedSessionIds?.length ?? dialog.count }), warning === null)
            } catch (raw) {
              const error = normalizeError(raw)
              if (error.code === 'sessions-active' && stopActivity !== true) {
                patchDialog('delete-workspace', {
                  step: 'active', busy: false, error: null,
                  sessions: Array.isArray(error.sessions) ? error.sessions : [],
                })
                return
              }
              patchDialog('delete-workspace', { step: 'error', busy: false, error })
            }
          },

          async submitTransfer(stopActivity) {
            const state = store.getSnapshot()
            const dialog = state.dialog
            if (dialog === null || dialog.kind !== 'transfer' || dialog.busy === true) return
            const targetWorkspaceId = dialog.targetWorkspaceId
            if (targetWorkspaceId === null || targetWorkspaceId === undefined) return
            const t = translate()
            patchDialog('transfer', { step: 'running', busy: true, error: null, activity: [] })
            try {
              const result = await requestJson(ROUTES.transfer, {
                sessionId: dialog.sessionId,
                targetWorkspaceId,
                stopActivity: stopActivity === true,
              })
              await refreshSessions({ present: [dialog.sessionId] })
              await waitForWorkspaceMember(targetWorkspaceId, dialog.sessionId, true)
              if (dialog.wasCurrent) {
                try {
                  ctx.uiWorkspace.openSession(dialog.sessionId)
                } catch (error) {
                  console.error('[session-manager] could not reopen the transferred session', error)
                }
              }
              store.set({ ...store.getSnapshot(), dialog: null, drag: null })
              const warning = warningText(t, result.warnings)
              notify(warning ?? t('toast.transferred', { workspace: result.workspaceTitle || workspaceLabel(workspaceViewOf(targetWorkspaceId)) }), warning === null, {
                label: t('action.open'),
                run: () => { ctx.uiWorkspace.openSession(dialog.sessionId) },
                failureLabel: t('toast.actionFailed'),
              })
            } catch (raw) {
              const error = normalizeError(raw)
              await refreshSessions({ present: [dialog.sessionId] })
              if (error.code === 'session-active' && stopActivity !== true) {
                patchDialog('transfer', {
                  step: 'active', busy: false, error: null,
                  activity: Array.isArray(error.activity) ? error.activity : [],
                })
                return
              }
              patchDialog('transfer', { step: 'error', busy: false, error })
            }
          },

          async submitImport() {
            const state = store.getSnapshot()
            const dialog = state.dialog
            if (dialog === null || dialog.kind !== 'import' || dialog.busy === true) return
            if (dialog.file === null || dialog.file === undefined || dialog.workspaceId === null || dialog.workspaceId === undefined) return
            const t = translate()
            const file = dialog.file
            patchDialog('import', {
              step: 'running', busy: true, error: null,
              phase: 'uploading', progressFraction: null,
            })
            try {
              const result = await uploadZip(file, dialog.workspaceId, (phase, fraction) => {
                patchDialog('import', {
                  phase, progressFraction: fraction === null ? null : fraction,
                })
              })
              await refreshSessions({ present: [result.sessionId] })
              await waitForWorkspaceMember(dialog.workspaceId, result.sessionId, true)
              store.set({ ...store.getSnapshot(), dialog: null, drag: null })
              notify(t('toast.imported'), true, {
                label: t('action.open'),
                run: () => {
                  try {
                    ctx.uiWorkspace.openSession(result.sessionId)
                  } catch (error) {
                    console.error('[session-manager] could not open the imported session', error)
                  }
                },
                failureLabel: t('toast.actionFailed'),
              })
            } catch (raw) {
              patchDialog('import', {
                step: 'confirm', busy: false, error: normalizeError(raw),
                phase: null, progressFraction: null,
              })
            }
          },
        }

        // DSH 0.3.0-rc.4 has no extension slot inside the workspace section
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

        ctx.slots.inject('contextMenu.icon', function* () {
          for (const [key, Icon] of Object.entries({
            'sessionManager.export': ExportIcon,
            'sessionManager.import': ImportIcon,
            'sessionManager.transfer': TransferIcon,
            'sessionManager.delete': TrashIcon,
          })) {
            yield ctx.slots.register({ name: 'contextMenu.icon', key }, Icon)
          }
        })

        ctx.effect(() => ctx.contextMenus.register({
          id: 'sessionManager.session-actions',
          target: 'session',
          order: 550,
          observe: () => [ctx.locale, ctx.sessions.list, ctx.workspaces.list],
          resolve: (target) => {
            const t = ctx.locale.bind(NS)
            const summary = ctx.sessions.list.getSnapshot().byId?.[target.sessionId]
            if (summary?.origin === 'subagent' || summary?.origin === 'side') return []
            return [
              {
                id: 'export', label: t('menu.export'), icon: { key: 'sessionManager.export' },
                run: () => actions.exportSession(target.sessionId),
              },
              {
                id: 'transfer', label: t('menu.transfer'), icon: { key: 'sessionManager.transfer' },
                run: () => actions.openTransfer(target.sessionId, target.displayTitle),
              },
            ]
          },
        }), 'session-manager: session actions')

        ctx.effect(() => ctx.contextMenus.register({
          id: 'sessionManager.session-delete',
          target: 'session',
          order: 700,
          observe: () => [ctx.locale],
          resolve: (target) => {
            const t = ctx.locale.bind(NS)
            return [{
              id: 'delete', label: t('menu.deleteSession'), icon: { key: 'sessionManager.delete' },
              danger: true, separatorBefore: true, afterContent: true,
              run: () => actions.openDeleteSession(target.sessionId, target.displayTitle),
            }]
          },
        }), 'session-manager: session delete')

        ctx.effect(() => ctx.contextMenus.register({
          id: 'sessionManager.session-header-actions',
          target: 'sessionHeader',
          order: 700,
          observe: () => [ctx.locale, ctx.sessions.list],
          resolve: (target) => {
            const t = ctx.locale.bind(NS)
            const summary = ctx.sessions.list.getSnapshot().byId?.[target.sessionId]
            const ordinary = summary?.origin !== 'subagent' && summary?.origin !== 'side'
            return [
              ...(ordinary ? [{
                id: 'transfer', label: t('menu.transfer'), icon: { key: 'sessionManager.transfer' },
                run: () => actions.openTransfer(target.sessionId),
              }] : []),
              {
                id: 'delete', label: t('menu.deleteSession'), icon: { key: 'sessionManager.delete' },
                danger: true, separatorBefore: true, afterContent: true,
                run: () => actions.openDeleteSession(target.sessionId),
              },
            ]
          },
        }), 'session-manager: session header actions')

        ctx.effect(() => ctx.contextMenus.register({
          id: 'sessionManager.workspace-import',
          target: 'workspace',
          order: 150,
          observe: () => [ctx.locale],
          resolve: (target) => {
            const t = ctx.locale.bind(NS)
            return [{
              id: 'import', label: t('menu.import'), icon: { key: 'sessionManager.import' },
              run: () => actions.openImport(target.workspaceId),
            }]
          },
        }), 'session-manager: workspace import')

        ctx.effect(() => ctx.contextMenus.register({
          id: 'sessionManager.workspace-delete-all',
          target: 'workspace',
          order: 350,
          observe: () => [ctx.locale, ctx.workspaces.list],
          resolve: (target) => {
            const t = ctx.locale.bind(NS)
            const workspace = ctx.workspaces.list.getSnapshot().items.find(item => item.workspaceId === target.workspaceId)
            if (workspace === undefined || workspace.sessionIds.length === 0) return []
            return [{
              id: 'delete-all', label: t('menu.deleteWorkspaceSessions'), icon: { key: 'sessionManager.delete' },
              danger: true, separatorBefore: true,
              run: () => actions.openDeleteWorkspace(target),
            }]
          },
        }), 'session-manager: delete workspace sessions')

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'sessionManager.dialog',
          locale: NS,
          inject: () => ({ hooks: { sessionManager: store }, actions }),
        }, Overlay))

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
  },
})
