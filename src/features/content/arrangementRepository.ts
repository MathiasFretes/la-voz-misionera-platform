import type { WorshipPlan } from '../../contracts/worshipPlan'

export type ArrangementDocument = {
  name: string
  genre: string
  preparation: 'new' | 'rehearsed' | 'assembled'
  links: { label: string; url: string }[]
  song: WorshipPlan['songs'][number]
}
export type Arrangement = {
  id: string
  sourceSongId: string
  revision: number
  document: ArrangementDocument
  canEdit?: boolean
}
export type CatalogSong = {
  id: string
  title: string
  artist: string | null
  default_key: string | null
}
export type ArrangementScope = {
  userId: string
  churchId: string
  annexId: string
}
export type ArrangementOperation = {
  id: string
  arrangementId: string
  sourceSongId: string
  revision: number
  document: ArrangementDocument
}
export class ArrangementError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
async function request<T>(
  scope: ArrangementScope,
  path: string,
  data?: unknown,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/data/${path}`, {
      method: data === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'X-LVM-Account': scope.userId,
        ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    })
  } catch {
    throw new ArrangementError(
      0,
      'No se pudo confirmar el guardado. Reintentá la misma operación.',
    )
  }
  if (!response.ok)
    throw new ArrangementError(
      response.status,
      response.status === 409
        ? 'El arreglo cambió. Tu copia se conserva; consultá el historial antes de continuar.'
        : response.status === 401 || response.status === 403
          ? 'Tu cuenta ya no tiene acceso a estos arreglos.'
          : 'No se pudo completar la operación. Tu copia se conserva.',
    )
  return response.json() as Promise<T>
}
const scopeData = (scope: ArrangementScope) => ({
  p_church_id: scope.churchId,
  p_annex_id: scope.annexId,
})
export const listArrangements = (scope: ArrangementScope) =>
  request<Arrangement[]>(scope, 'rpc/list_song_arrangements', scopeData(scope))
export const arrangementVersions = (scope: ArrangementScope, id: string) =>
  request<Arrangement[]>(scope, 'rpc/get_song_arrangement_versions', {
    ...scopeData(scope),
    p_arrangement_id: id,
  })
export const saveArrangement = (
  scope: ArrangementScope,
  operation: ArrangementOperation,
) =>
  request<Arrangement>(scope, 'rpc/save_song_arrangement', {
    ...scopeData(scope),
    p_arrangement_id: operation.arrangementId,
    p_source_song_id: operation.sourceSongId,
    p_expected_revision: operation.revision,
    p_operation_id: operation.id,
    p_document: operation.document,
  })
export const searchArrangementSongs = (
  scope: ArrangementScope,
  term: string,
) => {
  const search = term
    .trim()
    .replace(/[%_*(),.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (search.length < 2) return Promise.resolve([] as CatalogSong[])
  return request<CatalogSong[]>(
    scope,
    `songs?select=id,title,artist,default_key&status=eq.published&is_deleted=eq.false&title=ilike.${encodeURIComponent(`*${search}*`)}&order=title.asc&limit=25`,
  )
}
