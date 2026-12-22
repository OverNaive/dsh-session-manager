import test from 'node:test'
import assert from 'node:assert/strict'
import { zipSync, strToU8 } from '../lib/vendor/fflate.mjs'

import {
  ARCHIVE_LIMITS,
  fileArchivePath,
  imageArchivePath,
  readSessionArchive,
  rewriteLogAttachmentRefs,
} from '../lib/archive.js'
import { SessionManagerError } from '../lib/errors.js'

const NOW = 1_700_000_000_000

function header(id, extra = {}) {
  return {
    type: 'session', version: 4, id, createdAt: NOW, cwd: '/tmp/session-manager-test',
    isSeeded: false, delegationDepth: 0, agentPreset: 'standard', ...extra,
  }
}

function titleEvents(title) {
  return [
    { type: 'session/title', seq: 0, time: NOW + 1, data: { title, messageSeqs: [], source: { kind: 'user' } } },
  ]
}

function turnEvents() {
  return [
    { type: 'turn/start', seq: 1, time: NOW + 2, data: { turn: 1 } },
    { type: 'turn/end', seq: 2, time: NOW + 3, data: { turn: 1, reason: { kind: 'completed' } } },
  ]
}

function logText(h, events = [...titleEvents('Test'), ...turnEvents()]) {
  return [h, ...events].map(entry => JSON.stringify(entry)).join('\n') + '\n'
}

function archive(files) {
  const encoded = {}
  for (const [name, value] of Object.entries(files)) {
    encoded[name] = typeof value === 'string' ? strToU8(value) : value
  }
  return zipSync(encoded)
}

function expectCode(fn, code) {
  assert.throws(fn, error => {
    assert.ok(error instanceof SessionManagerError, `expected SessionManagerError, got ${String(error)}`)
    assert.equal(error.code, code)
    return true
  })
}

test('reads a minimal single-session export and its title', () => {
  const id = 'session-minimal'
  const result = readSessionArchive(archive({ 'session.v4.jsonl': logText(header(id)) }))
  assert.equal(result.rootId, id)
  assert.equal(result.logs.length, 1)
  assert.equal(result.logs[0].isRoot, true)
  assert.equal(result.logs[0].events[0].data.title, 'Test')
  assert.equal(result.images.size, 0)
  assert.equal(result.files.size, 0)
})

test('accepts version-suffixed logs and reads a subagent tree', () => {
  const rootId = 'session-root'
  const childId = 'session-child'
  const grandchildId = 'session-grandchild'
  const root = header(rootId)
  const child = header(childId, { origin: 'subagent', parentSession: rootId, delegationDepth: 1 })
  const grandchild = header(grandchildId, { origin: 'subagent', parentSession: childId, delegationDepth: 2 })
  const result = readSessionArchive(archive({
    'session.jsonl': logText(root),
    [`subagents/${childId}/session.v4.jsonl`]: logText(child),
    [`subagents/${grandchildId}/session.v9.jsonl`]: logText(grandchild),
  }))
  assert.deepEqual(result.logs.map(log => log.header.id), [rootId, childId, grandchildId])
  assert.deepEqual(result.logs.map(log => log.isRoot), [true, false, false])
})

test('rejects archives that are not rooted at exactly one ordinary session', () => {
  const one = logText(header('session-a'))
  expectCode(() => readSessionArchive(archive({ 'other.jsonl': one })), 'invalid-archive')
  expectCode(() => readSessionArchive(archive({ 'session.v4.jsonl': one, 'session.v5.jsonl': one })), 'invalid-archive')
  expectCode(
    () => readSessionArchive(archive({ 'session.v4.jsonl': logText(header('session-child', { origin: 'subagent', parentSession: 'session-parent', delegationDepth: 1 })) })),
    'unsupported-root-session',
  )
  expectCode(
    () => readSessionArchive(archive({ 'session.v4.jsonl': logText(header('session-side', { origin: 'side', parentSession: 'session-parent' })) })),
    'unsupported-root-session',
  )
})

test('rejects an unconnected or cyclic subagent tree', () => {
  const root = logText(header('session-root'))
  const cycleA = logText(header('session-a', { origin: 'subagent', parentSession: 'session-b', delegationDepth: 1 }))
  const cycleB = logText(header('session-b', { origin: 'subagent', parentSession: 'session-a', delegationDepth: 1 }))
  expectCode(() => readSessionArchive(archive({
    'session.v4.jsonl': root,
    'subagents/session-a/session.v4.jsonl': cycleA,
    'subagents/session-b/session.v4.jsonl': cycleB,
  })), 'invalid-archive')

  const orphan = logText(header('session-orphan', { origin: 'subagent', parentSession: 'session-missing', delegationDepth: 1 }))
  expectCode(() => readSessionArchive(archive({
    'session.v4.jsonl': root,
    'subagents/session-orphan/session.v4.jsonl': orphan,
  })), 'invalid-archive')
})

test('reads, bounds and rewrites image and file attachments', () => {
  const rootId = 'session-attachments'
  const imageId = 'sha256:' + 'a'.repeat(64)
  const fileDigest = 'b'.repeat(64)
  const fileId = 'sha256:' + fileDigest
  const fileName = 'note.txt'
  const imageBytes = new Uint8Array([1, 2, 3, 4])
  const fileBytes = new Uint8Array([5, 6, 7])
  const imageRef = { attachmentId: imageId, mediaType: 'image/png', bytes: imageBytes.byteLength, width: 1, height: 1 }
  const fileRef = { attachmentId: fileId, name: fileName, bytes: fileBytes.byteLength }
  const events = [
    ...titleEvents('Attachments'),
    { type: 'turn/start', seq: 1, time: NOW + 2, data: { turn: 1 } },
    { type: 'step/start', seq: 2, time: NOW + 3, data: { turn: 1, step: 1 } },
    {
      type: 'user/message', seq: 3, time: NOW + 4, surfaceOp: 'append',
      data: {
        content: [{ type: 'text', text: 'look' }, { type: 'image', attachment: imageRef }, { type: 'file', attachment: fileRef }],
        source: { kind: 'user', rpcId: 'test-1' }, role: 'user', id: 'message-test-1',
      },
    },
    { type: 'step/end', seq: 4, time: NOW + 5, data: { turn: 1, step: 1 } },
    { type: 'turn/end', seq: 5, time: NOW + 6, data: { turn: 1, reason: { kind: 'completed' } } },
  ]
  const zip = archive({
    'session.v4.jsonl': logText(header(rootId), events),
    [imageArchivePath(imageRef)]: imageBytes,
    [fileArchivePath(fileRef)]: fileBytes,
  })
  const result = readSessionArchive(zip)
  assert.equal(result.images.size, 1)
  assert.equal(result.files.size, 1)
  assert.deepEqual([...result.images.values()][0].data, imageBytes)
  const key = `${fileId}\u0000${fileName}`
  assert.deepEqual([...result.files.values()][0].data, fileBytes)

  const newImage = { attachmentId: 'sha256:' + 'c'.repeat(64), mediaType: 'image/png', bytes: 9, width: 2, height: 2 }
  const newFile = { attachmentId: 'sha256:' + 'd'.repeat(64), name: 'copy.txt', bytes: 4 }
  rewriteLogAttachmentRefs(events, new Map([[imageId, newImage]]), new Map([[key, newFile]]))
  assert.deepEqual(events[3].data.content[1].attachment, newImage)
  assert.deepEqual(events[3].data.content[2].attachment, newFile)
})

test('rejects incomplete attachments and unsafe or oversized ZIP entries', () => {
  const imageId = 'sha256:' + 'a'.repeat(64)
  const imageRef = { attachmentId: imageId, mediaType: 'image/png', bytes: 3, width: 1, height: 1 }
  const events = [
    ...titleEvents('Incomplete'),
    { type: 'turn/start', seq: 1, time: NOW + 2, data: { turn: 1 } },
    { type: 'step/start', seq: 2, time: NOW + 3, data: { turn: 1, step: 1 } },
    {
      type: 'user/message', seq: 3, time: NOW + 4, surfaceOp: 'append',
      data: {
        content: [{ type: 'image', attachment: imageRef }],
        source: { kind: 'user', rpcId: 'test-2' }, role: 'user', id: 'message-test-2',
      },
    },
    { type: 'step/end', seq: 4, time: NOW + 5, data: { turn: 1, step: 1 } },
    { type: 'turn/end', seq: 5, time: NOW + 6, data: { turn: 1, reason: { kind: 'completed' } } },
  ]
  const root = logText(header('session-incomplete'), events)
  expectCode(() => readSessionArchive(archive({ 'session.v4.jsonl': root })), 'missing-attachment')
  expectCode(() => readSessionArchive(archive({
    'session.v4.jsonl': root,
    [imageArchivePath(imageRef)]: new Uint8Array([1, 2, 3]),
    'attachments-missing.txt': 'one attachment was not exported',
  })), 'missing-attachment')
  expectCode(() => readSessionArchive(archive({ '../session.v4.jsonl': root })), 'invalid-archive')
  expectCode(() => readSessionArchive(archive({
    'session.v4.jsonl': root,
    [imageArchivePath(imageRef)]: new Uint8Array([1, 2, 3]),
  }), { limits: { ...ARCHIVE_LIMITS, maxEntries: 1 } }), 'archive-too-large')
  expectCode(() => readSessionArchive(archive({
    'session.v4.jsonl': root,
    [imageArchivePath(imageRef)]: new Uint8Array([1, 2, 3]),
  }), { limits: { ...ARCHIVE_LIMITS, maxEntryBytes: 1 } }), 'archive-too-large')
})
