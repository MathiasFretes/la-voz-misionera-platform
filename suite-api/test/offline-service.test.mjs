import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  buildOfflineService,
  canonical,
  digest,
  offlinePath,
} from '../offline-service.mjs'
const service = JSON.parse(
  await readFile(
    new URL('../../fixtures/platform-service.json', import.meta.url),
    'utf8',
  ),
)
const scope = {
  userId: '00000000-0000-4000-8000-000000000001',
  churchId: '00000000-0000-4000-8000-000000000011',
  annexId: '00000000-0000-4000-8000-000000000021',
  serviceId: service.id,
}
const source = () => ({
  scope,
  service: JSON.parse(JSON.stringify(service)),
  serviceRevision: 3,
  assignmentRevision: 1,
  annexRevision: 1,
  rights: { kind: 'original', credit: 'LVM QA original content' },
  readings: [
    {
      reference: 'Capítulo de QA',
      version: 'Original',
      text: 'Texto de capítulo original para QA.',
      source: 'LVM QA',
    },
  ],
})
test('manifest retains order, outlines, readings and content hashes without participant or private data', () => {
  const input = source()
  input.participants = ['private name']
  input.privateNotes = 'secret'
  const { manifest, resources } = buildOfflineService(input)
  assert.deepEqual(
    manifest.resources.map((r) => r.id),
    [...service.items.map((i) => i.id), 'supplemental:0'],
  )
  assert.ok(manifest.resources.some((r) => r.kind === 'SERMON'))
  assert.ok(manifest.resources.some((r) => r.kind === 'SCRIPTURE'))
  assert.ok(manifest.resources.some((r) => r.kind === 'READING'))
  for (const resource of manifest.resources) {
    assert.equal(digest(resources.get(resource.sha256)), resource.sha256)
    assert.equal(
      Buffer.byteLength(canonical(resources.get(resource.sha256))),
      resource.bytes,
    )
  }
  assert.ok(!canonical(manifest).includes('private name'))
  assert.ok(!canonical(manifest).includes('secret'))
  const { sha256, ...payload } = manifest
  assert.equal(digest(payload), sha256)
})
test('scope, rights and revisions form part of the package identity', () => {
  const original = buildOfflineService(source()).manifest.sha256
  for (const key of [
    'serviceRevision',
    'assignmentRevision',
    'annexRevision',
  ]) {
    const next = source()
    next[key]++
    assert.notEqual(buildOfflineService(next).manifest.sha256, original)
  }
  const next = source()
  next.scope = { ...scope, annexId: '00000000-0000-4000-8000-000000000022' }
  assert.notEqual(buildOfflineService(next).manifest.sha256, original)
  assert.equal(digest({ b: 1, a: 2 }), digest({ a: 2, b: 1 }))
})
test('rejects incomplete service data and resource identifier collisions', () => {
  const next = source()
  next.service.items = []
  assert.throws(() => buildOfflineService(next))
  const bad = source()
  bad.service.items[0].privateNote = 'never cache'
  assert.throws(() => buildOfflineService(bad))
})
test('route requires an explicit church, annex, service and optional content hash', () => {
  const path = `/api/churches/${scope.churchId}/annexes/${scope.annexId}/services/${scope.serviceId}/offline`
  assert.deepEqual(offlinePath(path), {
    churchId: scope.churchId,
    annexId: scope.annexId,
    serviceId: scope.serviceId,
    hash: null,
  })
  assert.equal(offlinePath('/api/churches/no-annex/services/x/offline'), null)
  assert.equal(offlinePath(`${path}/bad`), null)
})

test('a cited chapter must be attached before the package is offered', () => {
  const input = source()
  const outline = input.service.items.find((item) => item.kind === 'SERMON')
  outline.sermon.body += ' [[biblia:Capítulo QA completo]]'
  assert.throws(() => buildOfflineService(input), { status: 400 })
  input.readings.push({
    reference: 'Capítulo QA completo',
    version: 'Original',
    text: 'Capítulo original íntegro.',
    source: 'LVM QA',
  })
  assert.ok(
    buildOfflineService(input).manifest.resources.some(
      (resource) => resource.kind === 'READING',
    ),
  )
})

test('identical chapter attachments are downloaded only once', () => {
  const input = source()
  input.readings.push({ ...input.readings[0] })
  const { manifest } = buildOfflineService(input)
  assert.equal(manifest.resources.filter((r) => r.kind === 'READING').length, 1)
})
