/** Shared host library and route registrations for the Session manager components. */

export {
  ROUTES,
  registerDeleteSessionRoute,
  registerDeleteWorkspaceSessionsRoute,
  registerImportRoute,
  registerTransferRoute,
} from './lib/routes.js'
export { ARCHIVE_LIMITS, collectAnyAttachmentRefs, collectLogAttachmentRefs, fileArchivePath, imageArchivePath,
  parseSessionLog, readSessionArchive, readZipEntries, rewriteLogAttachmentRefs } from './lib/archive.js'
export { SessionManagerError, apiError, errorMessage } from './lib/errors.js'
export { cleanAttachments, cleanupScheduleReferences, deleteSessions, resolveRootTrees, sessionActivity,
  stopOrReportActivity, workspaceRootSessionIds } from './lib/delete.js'
export { importSessionArchive, inspectSessionArchive } from './lib/import.js'
export { assertNotLive, drainLiveSubagents, releaseLiveRoot } from './lib/live-agent.js'
export { transferSession } from './lib/transfer.js'
