/**
 * Read and validate the single-session ZIP written by DSH's built-in
 * "Download session log" action. No new archive format is introduced.
 *
 * A ZIP contains one root `session[.vN].jsonl`, optional
 * `subagents/<id>/session[.vN].jsonl` logs, `media/*`, `files/*`, and an
 * optional `attachments-missing.txt`. The reader never extracts paths; it
 * keeps only recognized in-memory entries and refuses traversal-shaped names.
 */

import { unzipSync } from './vendor/fflate.mjs'
import { SESSION_FORMAT_VERSION } from '@deepseek-ai/dsh-session'
import { validateSessionLog } from '@deepseek-ai/dsh-session-store'
import { SessionManagerError, errorMessage } from './errors.js'

/** Upload and expansion bounds for one session archive. */
export const ARCHIVE_LIMITS = Object.freeze({
  maxUploadBytes: 256 * 1024 * 1024,
  maxEntries: 20_000,
  maxEntryBytes: 128 * 1024 * 1024,
  maxUncompressedBytes: 512 * 1024 * 1024,
})

const ROOT_LOG = /^session(?:\.v\d+)?\.jsonl$/
const SUBAGENT_LOG = /^subagents\/([^/]+)\/session(?:\.v\d+)?\.jsonl$/
const IMAGE_EXTENSIONS = Object.freeze({
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
})

function fail(code, message, details = {}) {
  throw new SessionManagerError(code, message, details)
}

/**
 * Validate all entry names before decompression, then expand with explicit
 * limits. Duplicate names are refused because they make an archive ambiguous.
 * @param {Uint8Array} bytes
 * @param {typeof ARCHIVE_LIMITS} limits
 */
export function readZipEntries(bytes, limits = ARCHIVE_LIMITS) {
  if (!(bytes instanceof Uint8Array)) fail('invalid-archive', 'archive data must be bytes')
  if (bytes.byteLength > limits.maxUploadBytes) {
    fail('archive-too-large', `archive exceeds ${limits.maxUploadBytes} bytes`, { maxUploadBytes: limits.maxUploadBytes })
  }
  const names = new Set()
  let entries = 0
  let total = 0
  let files
  try {
    files = unzipSync(bytes, {
      filter(info) {
        const name = info.name
        if (typeof name !== 'string' || name.length === 0) fail('invalid-archive', 'archive contains an unnamed entry')
        if (name.includes('\\') || name.includes('\0') || name.startsWith('/') || name.split('/').some(part => part === '..')) {
          fail('invalid-archive', `archive entry has an unsafe path: ${name}`)
        }
        if (++entries > limits.maxEntries) fail('archive-too-large', 'archive contains too many entries')
        if (names.has(name)) fail('invalid-archive', `archive contains duplicate entry: ${name}`)
        names.add(name)
        if (name.endsWith('/')) return false
        if (!Number.isSafeInteger(info.originalSize) || info.originalSize < 0) {
          fail('invalid-archive', `archive entry has an invalid size: ${name}`)
        }
        if (info.originalSize > limits.maxEntryBytes) {
          fail('archive-too-large', `archive entry exceeds ${limits.maxEntryBytes} bytes: ${name}`)
        }
        total += info.originalSize
        if (total > limits.maxUncompressedBytes) {
          fail('archive-too-large', `expanded archive exceeds ${limits.maxUncompressedBytes} bytes`)
        }
        return true
      },
    })
  } catch (error) {
    if (error instanceof SessionManagerError) throw error
    fail('invalid-archive', `cannot read ZIP archive: ${errorMessage(error)}`)
  }
  return files
}

function parseJson(text, label) {
  try {
    return JSON.parse(text)
  } catch (error) {
    fail('invalid-session-log', `${label} is not valid JSON: ${errorMessage(error)}`)
  }
}

function validateLog(header, events, inheritedEventCount, label, projections) {
  try {
    validateSessionLog(header, events, inheritedEventCount, undefined, projections)
  } catch (error) {
    fail('invalid-session-log', `${label} failed session validation: ${errorMessage(error)}`, { log: label })
  }
  return { header, events, inheritedEventCount, label }
}

/**
 * Parse one canonical exported JSONL log and validate it before returning it.
 * @param {Uint8Array} data
 * @param {string} label archive entry path, used only in diagnostics
 * @param {readonly unknown[]} projections registered message projections
 */
export function parseSessionLog(data, label, projections = []) {
  let text
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    fail('invalid-session-log', `${label} is not valid UTF-8`)
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  const lines = text.split('\n')
  while (lines.length > 0 && lines.at(-1) === '') lines.pop()
  if (lines.length === 0) fail('invalid-session-log', `${label} is empty`)
  const rawHeader = parseJson(lines[0], `${label} header`)
  if (rawHeader === null || typeof rawHeader !== 'object' || Array.isArray(rawHeader) || rawHeader.type !== 'session') {
    fail('invalid-session-log', `${label} does not start with a DSH session header`)
  }
  if (rawHeader.version !== SESSION_FORMAT_VERSION) {
    fail('unsupported-session-format', `${label} uses session format ${String(rawHeader.version)}; this DSH reads format ${SESSION_FORMAT_VERSION}`)
  }
  const header = { ...rawHeader }
  delete header.type
  const events = []
  for (let index = 1; index < lines.length; index += 1) {
    const event = parseJson(lines[index], `${label} event ${index - 1}`)
    if (event === null || typeof event !== 'object' || Array.isArray(event)) {
      fail('invalid-session-log', `${label} event ${index - 1} is not an object`)
    }
    events.push(event)
  }
  let inheritedEventCount = 0
  if (header.isSeeded === true) {
    for (let index = events.length - 1; index >= 0; index -= 1) {
      if (events[index]?.type === 'session/end-seed' && events[index]?.data?.inherited === true) {
        inheritedEventCount = index
        break
      }
    }
    if (inheritedEventCount === 0 && events[0]?.type !== 'session/end-seed') {
      fail('invalid-session-log', `${label} is a seeded session without an inherited seed marker`)
    }
  }
  return validateLog(header, events, inheritedEventCount, label, projections)
}

/** Call `visit(block)` for each first-party attachment block, matching the built-in exporter. */
function forEachAttachmentBlock(event, visit) {
  const data = event?.data
  if (data === null || typeof data !== 'object' || Array.isArray(data)) return
  const eachContent = (content) => {
    if (!Array.isArray(content)) return
    for (const block of content) {
      if (block === null || typeof block !== 'object' || Array.isArray(block)) continue
      if ((block.type === 'image' || block.type === 'file') && block.attachment !== null && typeof block.attachment === 'object') {
        visit(block)
      }
    }
  }
  switch (event.type) {
    case 'user/message':
    case 'tool/ptc-dispatch':
      eachContent(data.content)
      return
    case 'system/message':
    case 'developer/message':
    case 'tool/result':
    case 'team/message/queued':
      eachContent(data.message?.content)
      return
    case 'agent/inbox/spliced':
      if (Array.isArray(data.inserted)) {
        for (const message of data.inserted) eachContent(message?.content)
      }
      return
    case 'compaction/summary':
      eachContent(data.summary)
      eachContent(data.rawOutput)
      return
    case 'assistant/message':
      eachContent(data.message?.content)
      break
    case 'assistant/attempt':
      break
    default:
      return
  }
  if (Array.isArray(data.stream)) {
    for (const record of data.stream) {
      if (record?.type === 'chunk' && record.chunk?.type === 'block-end') eachContent([record.chunk.block])
    }
  }
}

/**
 * Collect attachment references from all declared content positions in one log.
 * @param {readonly object[]} events
 * @returns {{images: Map<string, object>, files: Map<string, object>}}
 */
export function collectLogAttachmentRefs(events) {
  const images = new Map()
  const files = new Map()
  for (const event of events) {
    forEachAttachmentBlock(event, (block) => {
      if (block.type === 'image') images.set(String(block.attachment.attachmentId), block.attachment)
      else files.set(`${String(block.attachment.attachmentId)}\u0000${String(block.attachment.name)}`, block.attachment)
    })
  }
  return { images, files }
}

/** Recursively collect every attachment-shaped object for conservative retention checks. */
export function collectAnyAttachmentRefs(value, images = new Map(), files = new Map()) {
  if (Array.isArray(value)) {
    for (const member of value) collectAnyAttachmentRefs(member, images, files)
    return { images, files }
  }
  if (value === null || typeof value !== 'object') return { images, files }
  const block = value
  if ((block.type === 'image' || block.type === 'file')
    && block.attachment !== null && typeof block.attachment === 'object'
    && typeof block.attachment.attachmentId === 'string') {
    if (block.type === 'image') images.set(String(block.attachment.attachmentId), block.attachment)
    else files.set(`${String(block.attachment.attachmentId)}\u0000${String(block.attachment.name)}`, block.attachment)
  }
  for (const member of Object.values(block)) collectAnyAttachmentRefs(member, images, files)
  return { images, files }
}

/**
 * Replace attachment references in place using maps from old keys to new refs.
 * Only the same first-party positions the exporter reads are rewritten.
 */
export function rewriteLogAttachmentRefs(events, images, files) {
  for (const event of events) {
    forEachAttachmentBlock(event, (block) => {
      const key = block.type === 'image'
        ? String(block.attachment.attachmentId)
        : `${String(block.attachment.attachmentId)}\u0000${String(block.attachment.name)}`
      const next = block.type === 'image' ? images.get(key) : files.get(key)
      if (next !== undefined) block.attachment = next
    })
  }
}

/**
 * Archive path of one exported image, mirroring the built-in exporter.
 * @param {{attachmentId: string, mediaType: string}} ref
 */
export function imageArchivePath(ref) {
  const extension = IMAGE_EXTENSIONS[ref.mediaType]
  if (extension === undefined) fail('unsupported-attachment', `unsupported image media type: ${String(ref.mediaType)}`)
  return `media/${String(ref.attachmentId)}.${extension}`
}

/**
 * Archive path of one exported generic file, mirroring the built-in exporter.
 * @param {{attachmentId: string, name: string}} ref
 */
export function fileArchivePath(ref) {
  const digest = String(ref.attachmentId).replace(/^sha256:/u, '')
  if (!/^[a-f0-9]{64}$/u.test(digest)) fail('unsupported-attachment', `invalid file attachment digest: ${String(ref.attachmentId)}`)
  const name = String(ref.name).replace(/[\\/\u0000-\u001f\u007f]/gu, '_')
  const safeName = name === '.' || name === '..' || name === '' ? 'file' : name
  return `files/${digest.slice(0, 2)}/${digest}/${safeName}`
}

function attachmentBytes(entries, path, kind, ref) {
  const data = entries[path]
  if (data === undefined) {
    fail('missing-attachment', `archive is missing ${kind} attachment ${String(ref.attachmentId)}`, {
      attachmentId: String(ref.attachmentId),
      path,
    })
  }
  if (Number.isSafeInteger(ref.bytes) && ref.bytes !== data.byteLength) {
    fail('invalid-attachment', `attachment ${String(ref.attachmentId)} has ${data.byteLength} bytes, expected ${ref.bytes}`, {
      attachmentId: String(ref.attachmentId),
      path,
    })
  }
  return data
}

/**
 * Parse and validate one exported single-session ZIP.
 * @param {Uint8Array} bytes complete archive
 * @param {{projections?: readonly unknown[], limits?: typeof ARCHIVE_LIMITS}} [options]
 * @returns {{
 *   rootId: string,
 *   logs: Array<{header: object, events: object[], inheritedEventCount: number, label: string, isRoot: boolean}>,
 *   images: Map<string, {ref: object, path: string, data: Uint8Array}>,
 *   files: Map<string, {ref: object, path: string, data: Uint8Array}>,
 * }}
 */
export function readSessionArchive(bytes, options = {}) {
  const projections = options.projections ?? []
  const entries = readZipEntries(bytes, options.limits ?? ARCHIVE_LIMITS)
  const rootNames = Object.keys(entries).filter(name => ROOT_LOG.test(name)).sort()
  const subagentNames = Object.keys(entries).filter(name => SUBAGENT_LOG.test(name)).sort()
  if (rootNames.length === 0) fail('invalid-archive', 'archive contains no single-session root log')
  if (rootNames.length > 1) fail('invalid-archive', 'archive contains more than one root session log; it is not a single-session export')

  const logs = []
  const rootLog = parseSessionLog(entries[rootNames[0]], rootNames[0], projections)
  logs.push({ ...rootLog, isRoot: true })
  for (const name of subagentNames) {
    logs.push({ ...parseSessionLog(entries[name], name, projections), isRoot: false })
  }
  const rootHeader = logs[0].header
  if (rootHeader.origin === 'subagent' || rootHeader.origin === 'side') {
    fail('unsupported-root-session', `this export is rooted at a ${rootHeader.origin} session; export an ordinary session instead`)
  }
  const byId = new Map()
  for (const log of logs) {
    if (byId.has(String(log.header.id))) fail('invalid-archive', `archive repeats session id ${String(log.header.id)}`)
    byId.set(String(log.header.id), log)
  }
  const rootId = String(rootHeader.id)
  for (const log of logs.slice(1)) {
    if (log.header.origin !== 'subagent') {
      fail('invalid-archive', `subagent log ${log.label} does not carry origin "subagent"`)
    }
    if (typeof log.header.parentSession !== 'string' || !byId.has(log.header.parentSession)) {
      fail('invalid-archive', `subagent log ${log.label} names no parent session inside the archive`)
    }
    const seen = new Set([String(log.header.id)])
    let cursor = log.header
    while (String(cursor.id) !== rootId) {
      if (seen.has(String(cursor.parentSession))) fail('invalid-archive', 'subagent parent links contain a cycle')
      if (typeof cursor.parentSession !== 'string') fail('invalid-archive', `subagent log ${log.label} is not rooted at ${rootId}`)
      seen.add(String(cursor.parentSession))
      const parent = byId.get(cursor.parentSession)
      if (parent === undefined) fail('invalid-archive', `subagent log ${log.label} is not connected to the root session`)
      cursor = parent.header
    }
  }
  if (logs.some(log => !log.isRoot && log.header.origin !== 'subagent')) {
    fail('invalid-archive', 'archive contains non-subagent side logs')
  }

  const allImages = new Map()
  const allFiles = new Map()
  for (const log of logs) {
    const refs = collectLogAttachmentRefs(log.events)
    for (const [id, ref] of refs.images) allImages.set(id, ref)
    for (const [key, ref] of refs.files) allFiles.set(key, ref)
  }
  if (typeof entries['attachments-missing.txt'] === 'string' || (entries['attachments-missing.txt'] !== undefined && new TextDecoder().decode(entries['attachments-missing.txt']).trim() !== '')) {
    fail('missing-attachment', 'the export records attachments it could not include; export a complete session before importing')
  }
  const images = new Map()
  for (const [id, ref] of allImages) {
    const path = imageArchivePath(ref)
    images.set(id, { ref, path, data: attachmentBytes(entries, path, 'image', ref) })
  }
  const files = new Map()
  for (const [key, ref] of allFiles) {
    const path = fileArchivePath(ref)
    files.set(key, { ref, path, data: attachmentBytes(entries, path, 'file', ref) })
  }
  return { rootId, logs, images, files }
}
