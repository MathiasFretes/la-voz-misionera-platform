import { useEffect, useRef, useState } from 'react'
import { useSuiteUser } from '../features/auth/SuiteAuth'
import { usePlanning } from '../features/services/PlanningContext'
import { churchRpc } from '../features/auth/churchRepository'
import type { Annex } from '../features/auth/AnnexAdministration'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Field } from '../ui/Field'
import { PageHeader } from '../ui/PageHeader'
import {
  parseSongNotation,
  formatSongNotation,
} from '../domain/service/songNotation'
import { parseWorshipPlan } from '../contracts/worshipPlan'
import {
  ArrangementError,
  arrangementVersions,
  listArrangements,
  saveArrangement,
  searchArrangementSongs,
  type Arrangement,
  type ArrangementDocument,
  type ArrangementOperation,
  type ArrangementScope,
  type CatalogSong,
} from '../features/content/arrangementRepository'

const preparationLabels = {
  new: 'Nueva',
  rehearsed: 'Ensayada',
  assembled: 'Ensamblada',
}
type Draft = {
  source: CatalogSong
  id: string
  revision: number
  document: ArrangementDocument
  notation: string
  links: string
}
type StoredDraft = { draft: Draft; pending: ArrangementOperation | null }
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'No se pudo completar la operación.'

function ArrangementEditor({
  scope,
  value,
  onClose,
  onSaved,
}: {
  scope: ArrangementScope
  value: Arrangement | CatalogSong
  onClose: () => void
  onSaved: () => void
}) {
  const existing = 'document' in value ? value : null
  const source: CatalogSong = existing
    ? {
        id: existing.sourceSongId,
        title: existing.document.song.title,
        artist: null,
        default_key: existing.document.song.key,
      }
    : (value as CatalogSong)
  const storageKey = `lvm.arrangement.draft.v1:${scope.userId}:${scope.churchId}:${scope.annexId}:${existing?.id ?? source.id}`
  const initial: Draft = existing
    ? {
        source,
        id: existing.id,
        revision: existing.revision,
        document: structuredClone(existing.document),
        notation: formatSongNotation(existing.document.song.sections),
        links: existing.document.links
          .map((link) => `${link.label} | ${link.url}`)
          .join('\n'),
      }
    : {
        source,
        id: crypto.randomUUID(),
        revision: 0,
        document: {
          name: '',
          genre: '',
          preparation: 'new',
          links: [],
          song: {
            songId: source.id,
            title: source.title,
            key: source.default_key || 'C',
            arrangement: [1],
            sections: [],
          },
        },
        notation: '',
        links: '',
      }
  const [recovered] = useState(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const saved = JSON.parse(raw) as StoredDraft
        if (
          !saved.draft ||
          saved.draft.source?.id !== source.id ||
          !Number.isSafeInteger(saved.draft.revision) ||
          typeof saved.draft.notation !== 'string' ||
          typeof saved.draft.links !== 'string' ||
          !saved.draft.document?.song ||
          typeof saved.draft.document.name !== 'string' ||
          !['new', 'rehearsed', 'assembled'].includes(
            saved.draft.document.preparation,
          ) ||
          (saved.pending &&
            (saved.pending.arrangementId !== saved.draft.id ||
              saved.pending.sourceSongId !== source.id))
        )
          throw new Error(
            'La copia local no se pudo recuperar. Conservá el almacenamiento para revisión.',
          )
        return {
          draft: saved.draft,
          pending: saved.pending ?? null,
          error: '',
          blocked: false,
        }
      }
      return { draft: initial, pending: null, error: '', blocked: false }
    } catch (cause) {
      return {
        draft: initial,
        pending: null,
        error: errorText(cause),
        blocked: true,
      }
    }
  })
  const [draft, setDraft] = useState(recovered.draft),
    [pending, setPending] = useState<ArrangementOperation | null>(
      recovered.pending,
    )
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(recovered.error)
  const [blocked, setBlocked] = useState(recovered.blocked),
    [conflict, setConflict] = useState(false),
    [history, setHistory] = useState<Arrangement[]>([])
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const persist = (next: Draft, operation: ArrangementOperation | null) => {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ draft: next, pending: operation } satisfies StoredDraft),
    )
  }
  function change(next: Draft) {
    setDraft(next)
    try {
      persist(next, pending)
      setBlocked(false)
      setError('')
    } catch {
      setBlocked(true)
      setError(
        'No se pudo guardar la copia local. Descargala antes de salir e intentá cambiar el campo de nuevo.',
      )
    }
  }
  async function historyLoad() {
    try {
      const rows = await arrangementVersions(scope, draft.id)
      if (active.current) setHistory(rows)
    } catch (cause) {
      if (active.current) setError(errorText(cause))
    }
  }
  async function save() {
    if (busy || blocked) return
    setBusy(true)
    setError('')
    try {
      let operation = pending
      if (!operation) {
        const unchanged =
          existing &&
          draft.notation === formatSongNotation(existing.document.song.sections)
        const sections = unchanged
          ? existing.document.song.sections
          : parseSongNotation(draft.notation)
        const links = draft.links
          .split('\n')
          .filter((line) => line.trim())
          .map((line) => {
            const separator = line.indexOf('|')
            if (separator < 1)
              throw new Error('Cada enlace necesita nombre | https://dirección')
            const label = line.slice(0, separator).trim(),
              url = line.slice(separator + 1).trim()
            if (new URL(url).protocol !== 'https:')
              throw new Error('Los enlaces deben usar HTTPS.')
            return { label, url }
          })
        const document: ArrangementDocument = {
          ...draft.document,
          name: draft.document.name.trim(),
          links,
          song: {
            ...draft.document.song,
            sections,
            arrangement: unchanged
              ? existing.document.song.arrangement
              : sections.map((_, i) => i + 1),
          },
        }
        if (!document.name)
          throw new Error('Escribí un nombre para el arreglo.')
        if (
          !/^(C|C#|Db|D|D#|Eb|E|F|F#|Gb|G|G#|Ab|A|A#|Bb|B)m?$/.test(
            document.song.key,
          )
        )
          throw new Error('Elegí un tono válido, por ejemplo G, Bb o F#m.')
        parseWorshipPlan({
          schemaVersion: '0.1',
          serviceId: 'validation',
          setlistId: 'validation',
          name: document.name,
          songs: [document.song],
        })
        operation = {
          id: crypto.randomUUID(),
          arrangementId: draft.id,
          sourceSongId: source.id,
          revision: draft.revision,
          document,
        }
        persist(draft, operation)
        setPending(operation)
      }
      const result = await saveArrangement(scope, operation)
      // Never replace or remove another account/scope's local record.
      const currentRaw = localStorage.getItem(storageKey)
      if (
        currentRaw &&
        (JSON.parse(currentRaw) as StoredDraft).pending?.id === operation.id
      )
        localStorage.removeItem(storageKey)
      if (!active.current) return
      setPending(null)
      setDraft((current) => ({
        ...current,
        revision: result.revision,
        document: result.document,
      }))
      onSaved()
    } catch (cause) {
      if (active.current) {
        setError(errorText(cause))
        if (cause instanceof ArrangementError && cause.status === 409)
          setConflict(true)
        if (
          cause instanceof ArrangementError &&
          [400, 422].includes(cause.status)
        ) {
          try {
            persist(draft, null)
            setPending(null)
          } catch {
            setBlocked(true)
          }
        }
      }
    } finally {
      if (active.current) setBusy(false)
    }
  }
  function exportDraft() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ draft, pending }, null, 2)], {
        type: 'application/json',
      }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'lvm-arreglo-copia-local.json'
    link.click()
    URL.revokeObjectURL(url)
  }
  function chooseRevision(version: Arrangement) {
    const next: Draft = {
      ...draft,
      revision: history[0].revision,
      document: structuredClone(version.document),
      notation: formatSongNotation(version.document.song.sections),
      links: version.document.links
        .map((link) => `${link.label} | ${link.url}`)
        .join('\n'),
    }
    try {
      persist(next, null)
      setDraft(next)
      setPending(null)
      setConflict(false)
      setError('')
    } catch {
      setError(
        'No se pudo conservar la elección. Descargá tu copia antes de continuar.',
      )
      setBlocked(true)
    }
  }
  return (
    <Card
      as="section"
      aria-label="Editar arreglo"
      className="form-stack arrangement-editor"
    >
      <h2>
        {existing
          ? 'Nueva revisión del arreglo'
          : 'Crear arreglo institucional'}
      </h2>
      <p>
        {source.title} ·{' '}
        {draft.revision
          ? `Revisión de origen ${draft.revision}`
          : 'Sin publicar'}
        . Cada guardado crea una versión; no modifica los cultos aprobados.
      </p>
      {error && <p role="alert">{error}</p>}
      {pending && !conflict && (
        <p role="status">
          Hay un guardado sin confirmar. Reintentá la misma operación antes de
          editar. Tu copia se conserva.
        </p>
      )}
      {conflict && (
        <p role="status">
          Conservamos tu copia. Consultá el historial y elegí explícitamente la
          versión desde la cual continuar.
        </p>
      )}
      <fieldset disabled={busy || !!pending} className="form-stack">
        <Field label="Nombre del arreglo" required>
          {(props) => (
            <input
              {...props}
              maxLength={160}
              value={draft.document.name}
              onChange={(e) =>
                change({
                  ...draft,
                  document: { ...draft.document, name: e.target.value },
                })
              }
            />
          )}
        </Field>
        <Field label="Género">
          {(props) => (
            <input
              {...props}
              maxLength={100}
              value={draft.document.genre}
              onChange={(e) =>
                change({
                  ...draft,
                  document: { ...draft.document, genre: e.target.value },
                })
              }
            />
          )}
        </Field>
        <Field label="Preparación">
          {(props) => (
            <select
              {...props}
              value={draft.document.preparation}
              onChange={(e) =>
                change({
                  ...draft,
                  document: {
                    ...draft.document,
                    preparation: e.target
                      .value as ArrangementDocument['preparation'],
                  },
                })
              }
            >
              {Object.entries(preparationLabels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Tono original del arreglo" required>
          {(props) => (
            <input
              {...props}
              value={draft.document.song.key}
              pattern="[A-G](#|b)?m?"
              onChange={(e) =>
                change({
                  ...draft,
                  document: {
                    ...draft.document,
                    song: { ...draft.document.song, key: e.target.value },
                  },
                })
              }
            />
          )}
        </Field>
        <Field
          label="Letra y acordes"
          hint="Secciones con # Estrofa o # Coro. Acordes entre corchetes: [G/B]Cantamos. Al cambiar el texto se usa el orden escrito de las secciones."
          required
        >
          {(props) => (
            <textarea
              {...props}
              rows={12}
              value={draft.notation}
              onChange={(e) => change({ ...draft, notation: e.target.value })}
            />
          )}
        </Field>
        <Field
          label="Enlaces y tutoriales"
          hint="Un enlace por línea: nombre | https://dirección"
        >
          {(props) => (
            <textarea
              {...props}
              rows={3}
              value={draft.links}
              onChange={(e) => change({ ...draft, links: e.target.value })}
            />
          )}
        </Field>
      </fieldset>
      <div className="actions">
        <Button
          variant="primary"
          loading={busy}
          disabled={blocked || conflict}
          onClick={() => {
            void save()
          }}
        >
          {pending ? 'Reintentar guardado' : 'Guardar nueva versión'}
        </Button>
        <Button onClick={exportDraft}>Descargar copia local</Button>
        {draft.revision > 0 && (
          <Button
            onClick={() => {
              void historyLoad()
            }}
          >
            Consultar historial
          </Button>
        )}
        <Button disabled={busy} onClick={onClose}>
          Cerrar editor
        </Button>
      </div>
      {history.length > 0 && (
        <section aria-label="Historial del arreglo">
          <h3>Versiones conservadas</h3>
          <p>
            Para resolver un conflicto, descargá primero tu copia. Elegir una
            versión reemplaza esta copia local y prepara una revisión basada en
            la versión actual.
          </p>
          {history.map((version) => (
            <details key={version.revision}>
              <summary>
                Versión {version.revision} · {version.document.name} ·{' '}
                {preparationLabels[version.document.preparation]}
              </summary>
              <pre>{formatSongNotation(version.document.song.sections)}</pre>
              <Button disabled={busy} onClick={() => chooseRevision(version)}>
                Preparar revisión desde versión {version.revision}
              </Button>
            </details>
          ))}
        </section>
      )}
    </Card>
  )
}

function AnnexArrangements({
  scope,
  canEdit,
}: {
  scope: ArrangementScope
  canEdit: boolean
}) {
  const [rows, setRows] = useState<Arrangement[]>([]),
    [versionsFor, setVersionsFor] = useState('')
  const [versions, setVersions] = useState<Arrangement[]>([]),
    [selected, setSelected] = useState<Arrangement | CatalogSong | null>(null)
  const [query, setQuery] = useState(''),
    [songs, setSongs] = useState<CatalogSong[]>([]),
    [filter, setFilter] = useState('')
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [loading, setLoading] = useState(true),
    [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let active = true
    listArrangements(scope)
      .then((result) => {
        if (active) {
          setRows(result)
          setLoading(false)
        }
      })
      .catch((cause) => {
        if (active) {
          setError(errorText(cause))
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [scope, refresh])
  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      searchArrangementSongs(scope, query)
        .then((result) => {
          if (active) setSongs(result)
        })
        .catch((cause) => {
          if (active) setError(errorText(cause))
        })
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [scope, query])
  useEffect(() => {
    let active = true
    if (versionsFor)
      arrangementVersions(scope, versionsFor)
        .then((result) => {
          if (active) setVersions(result)
        })
        .catch((cause) => {
          if (active) setError(errorText(cause))
        })
    return () => {
      active = false
    }
  }, [scope, versionsFor])
  const visible = rows.filter(
    (row) =>
      !filter ||
      `${row.document.name} ${row.document.song.title} ${row.document.genre} ${preparationLabels[row.document.preparation]}`
        .toLocaleLowerCase()
        .includes(filter.toLocaleLowerCase()),
  )
  return (
    <div className="form-stack">
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {selected && canEdit ? (
        <ArrangementEditor
          key={'document' in selected ? selected.id : `new:${selected.id}`}
          scope={scope}
          value={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null)
            setRefresh((n) => n + 1)
            setNotice(
              'Nueva versión guardada. Los cultos aprobados conservan su versión anterior.',
            )
          }}
        />
      ) : (
        <>
          <Field label="Buscar arreglos por canción, nombre, género o preparación">
            {(props) => (
              <input
                {...props}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            )}
          </Field>
          {loading ? (
            <p role="status">Cargando arreglos…</p>
          ) : visible.length === 0 ? (
            <p>No hay arreglos que coincidan en este anexo.</p>
          ) : (
            visible.map((row) => (
              <Card key={row.id} as="article">
                <h2>{row.document.name}</h2>
                <p>
                  {row.document.song.title} · {row.document.song.key} ·{' '}
                  {row.document.genre} ·{' '}
                  {preparationLabels[row.document.preparation]} · Versión{' '}
                  {row.revision}
                </p>
                <div className="actions">
                  <Button
                    onClick={() => {
                      setVersions([])
                      setVersionsFor(row.id)
                    }}
                  >
                    Ver versiones de {row.document.name}
                  </Button>
                  {canEdit && row.canEdit && (
                    <Button onClick={() => setSelected(row)}>
                      Editar {row.document.name}
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
          {versions.length > 0 && (
            <Card as="section" aria-label="Historial">
              <h2>Historial</h2>
              {versions.map((version) => (
                <details key={version.revision}>
                  <summary>
                    Versión {version.revision} · {version.document.name} ·{' '}
                    {preparationLabels[version.document.preparation]}
                  </summary>
                  <pre>
                    {formatSongNotation(version.document.song.sections)}
                  </pre>
                  {version.document.links.map((link) => (
                    <p key={link.url}>
                      <a href={link.url} rel="noreferrer" target="_blank">
                        {link.label}
                      </a>
                    </p>
                  ))}
                </details>
              ))}
            </Card>
          )}
          {canEdit && (
            <Card as="section" className="form-stack">
              <h2>Crear desde una canción publicada</h2>
              <Field
                label="Buscar canción por título"
                hint="Escribí al menos dos letras. Se muestran hasta 25 resultados."
              >
                {(props) => (
                  <input
                    {...props}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                )}
              </Field>
              {songs.map((song) => (
                <Button key={song.id} onClick={() => setSelected(song)}>
                  Crear arreglo de {song.title}
                  {song.artist ? ` · ${song.artist}` : ''}
                </Button>
              ))}
            </Card>
          )}
        </>
      )}
    </div>
  )
}

function ChurchArrangements({
  userId,
  churchId,
  canEdit,
}: {
  userId: string
  churchId: string
  canEdit: boolean
}) {
  const [annexes, setAnnexes] = useState<Annex[]>([]),
    [annexId, setAnnexId] = useState(''),
    [error, setError] = useState('')
  useEffect(() => {
    let active = true
    churchRpc<Annex[]>('list_annexes', { p_church_id: churchId })
      .then((rows) => {
        if (active) setAnnexes(rows.filter((row) => row.status === 'active'))
      })
      .catch((cause) => {
        if (active) setError(errorText(cause))
      })
    return () => {
      active = false
    }
  }, [churchId])
  const [scope, setScope] = useState<ArrangementScope | null>(null)
  return (
    <>
      <label>
        Anexo
        <select
          aria-label="Anexo"
          value={annexId}
          onChange={(e) => {
            setAnnexId(e.target.value)
            setScope(
              e.target.value
                ? { userId, churchId, annexId: e.target.value }
                : null,
            )
          }}
        >
          <option value="">Seleccioná un anexo</option>
          {annexes.map((annex) => (
            <option value={annex.id} key={annex.id}>
              {annex.name}
            </option>
          ))}
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      {scope && (
        <AnnexArrangements
          key={`${userId}:${churchId}:${annexId}`}
          scope={scope}
          canEdit={canEdit}
        />
      )}
    </>
  )
}

export function ArrangementsPage() {
  const user = useSuiteUser(),
    planning = usePlanning()
  return (
    <section className="form-stack">
      <PageHeader
        title="Arreglos musicales"
        description="Versiones institucionales por anexo, con historial y preparación. Los cultos conservan la versión que fue incorporada."
      />
      {user && planning?.selected && planning.selected !== 'legacy' ? (
        <ChurchArrangements
          key={`${user.id}:${planning.selected}`}
          userId={user.id}
          churchId={planning.selected}
          canEdit={planning.canEdit}
        />
      ) : (
        <p>Seleccioná una iglesia para consultar sus arreglos.</p>
      )}
    </section>
  )
}
