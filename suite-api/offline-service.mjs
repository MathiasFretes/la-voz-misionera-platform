import { createHash } from 'node:crypto'
import { validateServiceRecord } from './service-record.mjs'

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`)
      .join(',')}}`
  return JSON.stringify(value)
}
export const digest = (value) =>
  createHash('sha256').update(canonical(value)).digest('hex')
export function offlinePath(pathname) {
  const match =
    /^\/api\/churches\/([a-f0-9-]{36})\/annexes\/([a-f0-9-]{36})\/services\/([^/]+)\/offline(?:\/([a-f0-9]{64}))?$/.exec(
      pathname,
    )
  if (!match) return null
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
  if (!uuid.test(match[1]) || !uuid.test(match[2])) return null
  let id
  try {
    id = decodeURIComponent(match[3])
  } catch {
    throw Object.assign(new Error('Culto inválido'), { status: 400 })
  }
  if (!id.trim() || id.length > 200)
    throw Object.assign(new Error('Culto inválido'), { status: 400 })
  return {
    churchId: match[1],
    annexId: match[2],
    serviceId: id,
    hash: match[4] || null,
  }
}
export function buildOfflineService(source) {
  const service = source.service
  validateServiceRecord({ id: source.scope.serviceId, venue: '', service })
  const cited = new Set(
    service.items
      .filter((item) => item.kind === 'SERMON')
      .flatMap((item) =>
        [
          ...item.sermon.body.matchAll(
            /\[\[(?:biblia|bible):([^\]\n]{1,200})\]\]/gi,
          ),
        ].map((match) => match[1].trim().toLocaleLowerCase('es')),
      ),
  )
  const attached = new Set(
    [
      ...service.items
        .filter((item) => item.kind === 'SCRIPTURE')
        .map((item) => item.scripture.reference),
      ...source.readings.map((reading) => reading.reference),
    ].map((reference) => reference.trim().toLocaleLowerCase('es')),
  )
  if ([...cited].some((reference) => !attached.has(reference)))
    throw Object.assign(
      new Error(
        'Adjuntá las lecturas citadas con [[biblia:Referencia]] antes de preparar el paquete.',
      ),
      { status: 400 },
    )

  if (!service.items.length || service.items.length > 500)
    throw Object.assign(
      new Error('El culto debe tener entre 1 y 500 elementos'),
      { status: 400 },
    )
  const resources = service.items.map((item) => ({
    id: item.id,
    kind: item.kind,
    data: item,
  }))
  const includedReadings = new Set(
    service.items
      .filter((item) => item.kind === 'SCRIPTURE')
      .map((item) => digest(item.scripture)),
  )
  for (const [index, scripture] of source.readings.entries()) {
    if (includedReadings.has(digest(scripture))) continue
    includedReadings.add(digest(scripture))
    resources.push({
      id: `supplemental:${index}`,
      kind: 'READING',
      data: { id: `supplemental:${index}`, kind: 'SCRIPTURE', scripture },
    })
  }
  if (
    new Set(resources.map((resource) => resource.id)).size !== resources.length
  )
    throw Object.assign(new Error('Identificadores de contenido duplicados'), {
      status: 400,
    })
  const descriptors = resources.map(({ id, kind, data }) => ({
    id,
    kind,
    sha256: digest(data),
    bytes: Buffer.byteLength(canonical(data)),
  }))
  const manifest = {
    version: 1,
    scope: source.scope,
    churchName: source.churchName || source.scope.churchId,
    annexName: source.annexName || source.scope.annexId,
    serviceRevision: source.serviceRevision,
    assignmentRevision: source.assignmentRevision,
    annexRevision: source.annexRevision,
    rights: source.rights,
    service: {
      schemaVersion: service.schemaVersion,
      id: service.id,
      title: service.title,
      startsAt: service.startsAt,
      setlist: service.setlist,
    },
    resources: descriptors,
    totalBytes: descriptors.reduce((sum, resource) => sum + resource.bytes, 0),
  }
  if (manifest.totalBytes > 16 * 1024 * 1024)
    throw Object.assign(new Error('El paquete supera 16 MiB'), { status: 413 })
  return {
    manifest: { ...manifest, sha256: digest(manifest) },
    resources: new Map(
      resources.map((resource) => [digest(resource.data), resource.data]),
    ),
  }
}
