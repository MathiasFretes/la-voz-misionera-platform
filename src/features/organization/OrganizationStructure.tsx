import { useEffect, useRef, useState } from 'react'
import { useSuiteUser } from '../auth/SuiteAuth'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Field } from '../../ui/Field'
import {
  OrganizationError,
  organizationRpc,
  type OrganizationData,
  type OrganizationOperation,
  type OrganizationRow,
  type OrganizationScope,
} from './organizationRepository'

const actionLabels: Record<string, string> = {
  'ministry.save': 'Ministerio',
  'team.save': 'Equipo',
  'member.save': 'Asignación',
  'team.members': 'Composición de equipo',
  'account.removed': 'Baja de cuenta y archivo de asignación',
}
const text = (error: unknown) =>
  error instanceof Error ? error.message : 'No se pudo completar la operación.'
export function OrganizationStructure() {
  const user = useSuiteUser()
  const [scopeResult, setScopeResult] = useState<{
    userId: string
    rows: OrganizationScope[]
  } | null>(null)
  const scopes = scopeResult?.userId === user?.id ? scopeResult?.rows || [] : []
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    if (!user) return
    organizationRpc<OrganizationScope[]>(user.id, 'list_organization_scopes')
      .then((rows) => {
        if (active) {
          setScopeResult({ userId: user.id, rows })
          setSelected('')
          setError('')
        }
      })
      .catch((error) => {
        if (active) {
          setScopeResult({ userId: user.id, rows: [] })
          setSelected('')
          setError(text(error))
        }
      })
    return () => {
      active = false
    }
  }, [user])
  if (!user) return null
  const scope = scopes.find(
    (row) => `${row.churchId}:${row.annexId}` === selected,
  )
  return (
    <section className="form-stack" aria-label="Ministerios y equipos">
      <h2>Ministerios y equipos</h2>
      <p>
        Organización privada por iglesia y anexo. La función de responsable no
        modifica los permisos de la cuenta.
      </p>
      {error && <p role="alert">{error}</p>}
      <Field label="Ámbito organizacional">
        {(control) => (
          <select
            {...control}
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
          >
            <option value="">Elegí una iglesia y anexo</option>
            {scopes.map((row) => (
              <option
                key={`${row.churchId}:${row.annexId}`}
                value={`${row.churchId}:${row.annexId}`}
              >
                {row.churchName} · {row.annexName}
              </option>
            ))}
          </select>
        )}
      </Field>
      {!error && scopes.length === 0 && (
        <p role="status">
          No tenés ámbitos activos de administración organizacional.
        </p>
      )}
      {scope && (
        <OrganizationEditor
          key={`${user.id}:${selected}`}
          userId={user.id}
          scope={scope}
        />
      )}
    </section>
  )
}

type Kind = 'ministry' | 'team' | 'member'
type Draft = {
  kind: Kind
  id: string
  revision: number
  name: string
  status: 'active' | 'archived'
  parent: string
  user: string
  role: 'member' | 'responsible'
}
const fresh = (kind: Kind): Draft => ({
  kind,
  id: crypto.randomUUID(),
  revision: 0,
  name: '',
  status: 'active',
  parent: '',
  user: '',
  role: 'member',
})
function recoverOperation(key: string, scope: OrganizationScope) {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return { operation: null, failed: false }
    const op = JSON.parse(raw) as OrganizationOperation
    if (
      op.p_church_id !== scope.churchId ||
      op.p_annex_id !== scope.annexId ||
      !['ministry.save', 'team.save', 'member.save'].includes(op.p_action) ||
      !op.p_payload ||
      typeof op.p_payload !== 'object' ||
      !Object.values(op.p_payload).every(
        (value) => typeof value === 'string',
      ) ||
      typeof op.p_operation_id !== 'string' ||
      !Number.isSafeInteger(op.p_expected_revision) ||
      op.p_expected_revision < 0
    )
      throw new Error('Invalid saved organization operation')
    return { operation: op, failed: false }
  } catch {
    return { operation: null, failed: true }
  }
}
function draftFromOperation(op: OrganizationOperation): Draft {
  return {
    kind: op.p_action.split('.')[0] as Kind,
    id: op.p_entity_id,
    revision: op.p_expected_revision,
    name: op.p_payload.name || '',
    status: op.p_payload.status === 'archived' ? 'archived' : 'active',
    parent: op.p_payload.ministry_id || op.p_payload.team_id || '',
    user: op.p_payload.user_id || '',
    role: op.p_payload.role === 'responsible' ? 'responsible' : 'member',
  }
}
function OrganizationEditor({
  userId,
  scope,
}: {
  userId: string
  scope: OrganizationScope
}) {
  const key = `lvm.organization.pending.v1:${userId}:${scope.churchId}:${scope.annexId}`
  const [recovered] = useState(() => recoverOperation(key, scope))
  const [data, setData] = useState<OrganizationData | null>(null)
  const [draft, setDraft] = useState<Draft>(() =>
    recovered.operation
      ? draftFromOperation(recovered.operation)
      : fresh('ministry'),
  )
  const [pending, setPending] = useState<OrganizationOperation | null>(
    recovered.operation,
  )
  const [error, setError] = useState(
    recovered.failed
      ? 'No se pudo recuperar el almacenamiento local. No se enviarán cambios.'
      : '',
  )
  const [storageError, setStorageError] = useState(recovered.failed)
  const [conflict, setConflict] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(
    recovered.operation
      ? 'Hay una operación pendiente. Reintentá con su mismo UUID antes de seguir editando.'
      : '',
  )
  const alive = useRef(true)
  const alert = useRef<HTMLParagraphElement>(null)
  const input = { p_church_id: scope.churchId, p_annex_id: scope.annexId }
  const refresh = () =>
    organizationRpc<OrganizationData>(userId, 'get_organization', input)
  useEffect(() => {
    alive.current = true
    let current = true
    organizationRpc<OrganizationData>(userId, 'get_organization', {
      p_church_id: scope.churchId,
      p_annex_id: scope.annexId,
    })
      .then((rows) => {
        if (current) setData(rows)
      })
      .catch((error) => {
        if (current) {
          setData(null)
          setError(text(error))
        }
      })
    return () => {
      current = false
      alive.current = false
    }
  }, [key, userId, scope.churchId, scope.annexId])
  useEffect(() => {
    if (error) alert.current?.focus()
  }, [error])
  const rows = data
    ? draft.kind === 'ministry'
      ? data.ministries
      : draft.kind === 'team'
        ? data.teams
        : data.members
    : []
  const locked = busy || !!pending || storageError
  const edit = (kind: Kind, row?: OrganizationRow) => {
    if (locked) return
    setDraft(
      row
        ? {
            kind,
            id: row.id,
            revision: row.revision,
            name: row.name || '',
            status: row.status,
            parent: row.ministry_id || row.team_id || '',
            user: row.user_id || '',
            role: row.role || 'member',
          }
        : fresh(kind),
    )
    setError('')
    setMessage('')
    setConflict(false)
  }
  async function send(operation: OrganizationOperation) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      // Persist the exact request before any transport: uncertain retries reuse its UUID.
      sessionStorage.setItem(key, JSON.stringify(operation))
      setPending(operation)
      const result = await organizationRpc<{ row: OrganizationRow }>(
        userId,
        'mutate_organization',
        operation,
      )
      if (!alive.current) return
      sessionStorage.removeItem(key)
      setPending(null)
      setConflict(false)
      const next = await refresh()
      if (!alive.current) return
      setData(next)
      const kind = operation.p_action.split('.')[0] as Kind
      const row = result.row
      setDraft({
        kind,
        id: row.id,
        revision: row.revision,
        name: row.name || '',
        status: row.status,
        parent: row.ministry_id || row.team_id || '',
        user: row.user_id || '',
        role: row.role || 'member',
      })
      setMessage('Cambios guardados y confirmados por el servidor.')
    } catch (failure) {
      if (!alive.current) return
      if (failure instanceof OrganizationError) {
        setConflict(failure.status === 409 || failure.status === 400)
        if (failure.status === 401 || failure.status === 403) setData(null)
        setError(text(failure))
      } else if (
        failure instanceof DOMException &&
        ['QuotaExceededError', 'SecurityError'].includes(failure.name)
      ) {
        setStorageError(true)
        setError(
          'Falló el almacenamiento local. Conservá los datos; no se anunciará un guardado confirmado.',
        )
      } else
        setError(
          'No se pudo confirmar la operación. Revisá tu conexión y reintentá con el mismo UUID.',
        )
    } finally {
      if (alive.current) setBusy(false)
    }
  }
  async function rebase(discard: boolean) {
    setBusy(true)
    setError('')
    try {
      const next = await refresh()
      if (!alive.current) return
      const op = pending
      const kind = (op?.p_action.split('.')[0] || draft.kind) as Kind
      const id = op?.p_entity_id || draft.id
      const currentRows =
        kind === 'ministry'
          ? next.ministries
          : kind === 'team'
            ? next.teams
            : next.members
      const current = currentRows.find((row) => row.id === id)
      sessionStorage.removeItem(key)
      setData(next)
      setPending(null)
      setConflict(false)
      if (discard)
        setDraft(
          current
            ? {
                kind,
                id,
                revision: current.revision,
                name: current.name || '',
                status: current.status,
                parent: current.ministry_id || current.team_id || '',
                user: current.user_id || '',
                role: current.role || 'member',
              }
            : fresh(kind),
        )
      else
        setDraft((old) => ({
          ...old,
          kind,
          id,
          revision: current?.revision || 0,
        }))
      setMessage(
        discard
          ? 'Se descartaron los cambios locales.'
          : 'Revisión actual cargada. Revisá y guardá para crear una nueva operación.',
      )
    } catch (failure) {
      if (alive.current) setError(text(failure))
    } finally {
      if (alive.current) setBusy(false)
    }
  }
  const submit = () => {
    const payload: Record<string, string> =
      draft.kind === 'member'
        ? {
            team_id: draft.parent,
            user_id: draft.user,
            role: draft.role,
            status: draft.status,
          }
        : draft.kind === 'team'
          ? {
              ministry_id: draft.parent,
              name: draft.name.trim(),
              status: draft.status,
            }
          : { name: draft.name.trim(), status: draft.status }
    void send({
      ...input,
      p_action: `${draft.kind}.save`,
      p_entity_id: draft.id,
      p_expected_revision: draft.revision,
      p_operation_id: crypto.randomUUID(),
      p_payload: payload,
      p_team_revision:
        draft.kind === 'member'
          ? data?.teams.find((row) => row.id === draft.parent)?.revision || 0
          : null,
    })
  }
  return (
    <div className="organization-grid">
      <Card className="form-stack">
        <h3>Administrar estructura</h3>
        {error && (
          <p tabIndex={-1} ref={alert} role="alert">
            {error}
          </p>
        )}
        {message && <p role="status">{message}</p>}
        {!data && !error && <p role="status">Cargando organización…</p>}
        {pending && (
          <p>
            Operación pendiente: <code>{pending.p_operation_id}</code>
          </p>
        )}
        {pending && !conflict && (
          <Button
            disabled={busy || storageError || !data}
            onClick={() => void send(pending)}
          >
            Reintentar operación
          </Button>
        )}
        {conflict && (
          <div className="actions">
            <Button disabled={busy} onClick={() => void rebase(false)}>
              Cargar revisión actual y conservar formulario
            </Button>
            <Button disabled={busy} onClick={() => void rebase(true)}>
              Descartar cambios y recargar
            </Button>
          </div>
        )}
        {data && (
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
          >
            <Field label="Tipo de registro">
              {(control) => (
                <select
                  {...control}
                  disabled={locked}
                  value={draft.kind}
                  onChange={(event) => edit(event.target.value as Kind)}
                >
                  <option value="ministry">Ministerio</option>
                  <option value="team">Equipo</option>
                  <option value="member">Asignación de miembro</option>
                </select>
              )}
            </Field>
            <Field label="Registro">
              {(control) => (
                <select
                  {...control}
                  disabled={locked}
                  value={
                    rows.some((row) => row.id === draft.id) ? draft.id : ''
                  }
                  onChange={(event) =>
                    edit(
                      draft.kind,
                      rows.find((row) => row.id === event.target.value),
                    )
                  }
                >
                  <option value="">Nuevo registro</option>
                  {rows.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name || row.display_name} ·{' '}
                      {row.status === 'active' ? 'Activo' : 'Archivado'}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            {draft.kind !== 'ministry' && (
              <Field
                label={
                  draft.kind === 'team'
                    ? 'Ministerio del equipo'
                    : 'Equipo del miembro'
                }
                required
              >
                {(control) => (
                  <select
                    {...control}
                    disabled={locked || draft.revision > 0}
                    value={draft.parent}
                    onChange={(event) =>
                      setDraft({ ...draft, parent: event.target.value })
                    }
                  >
                    <option value="">Elegí un registro</option>
                    {(draft.kind === 'team' ? data.ministries : data.teams)
                      .filter(
                        (row) =>
                          row.status === 'active' || row.id === draft.parent,
                      )
                      .map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.name}
                        </option>
                      ))}
                  </select>
                )}
              </Field>
            )}
            {draft.kind !== 'member' ? (
              <Field
                label={
                  draft.kind === 'ministry'
                    ? 'Nombre del ministerio'
                    : 'Nombre del equipo'
                }
                required
              >
                {(control) => (
                  <input
                    {...control}
                    disabled={locked}
                    maxLength={160}
                    value={draft.name}
                    onChange={(event) =>
                      setDraft({ ...draft, name: event.target.value })
                    }
                  />
                )}
              </Field>
            ) : (
              <>
                <Field label="Miembro existente" required>
                  {(control) => (
                    <select
                      {...control}
                      disabled={locked || draft.revision > 0}
                      value={draft.user}
                      onChange={(event) =>
                        setDraft({ ...draft, user: event.target.value })
                      }
                    >
                      <option value="">Elegí un miembro activo</option>
                      {data.eligibleMembers.map((row) => (
                        <option key={row.user_id} value={row.user_id}>
                          {row.display_name}
                        </option>
                      ))}
                      {draft.user &&
                        !data.eligibleMembers.some(
                          (row) => row.user_id === draft.user,
                        ) && (
                          <option value={draft.user}>
                            Miembro sin pertenencia activa
                          </option>
                        )}
                    </select>
                  )}
                </Field>
                <Field label="Función en el equipo">
                  {(control) => (
                    <select
                      {...control}
                      disabled={locked}
                      value={draft.role}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          role: event.target.value as Draft['role'],
                        })
                      }
                    >
                      <option value="member">Miembro</option>
                      <option value="responsible">Responsable</option>
                    </select>
                  )}
                </Field>
              </>
            )}
            <Field label="Estado del registro">
              {(control) => (
                <select
                  {...control}
                  disabled={locked}
                  value={draft.status}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      status: event.target.value as Draft['status'],
                    })
                  }
                >
                  <option value="active">Activo</option>
                  <option value="archived">Archivado</option>
                </select>
              )}
            </Field>
            <Button
              type="submit"
              variant="primary"
              disabled={locked}
              loading={busy}
            >
              Guardar registro
            </Button>
          </form>
        )}
      </Card>
      <Card className="form-stack">
        <h3>Estructura organizacional</h3>
        {data?.ministries.length === 0 && (
          <p>No hay ministerios. Creá el primero para organizar sus equipos.</p>
        )}
        {data?.ministries.map((ministry) => (
          <article key={ministry.id} className="organization-node">
            <h4>
              {ministry.name} ·{' '}
              {ministry.status === 'active' ? 'Activo' : 'Archivado'}
            </h4>
            <Button
              disabled={locked}
              onClick={() => edit('ministry', ministry)}
            >
              Editar ministerio {ministry.name}
            </Button>
            {data.teams
              .filter((team) => team.ministry_id === ministry.id)
              .map((team) => (
                <section key={team.id} className="organization-node">
                  <h5>
                    {team.name} ·{' '}
                    {team.status === 'active' ? 'Activo' : 'Archivado'}
                  </h5>
                  <Button disabled={locked} onClick={() => edit('team', team)}>
                    Editar equipo {team.name}
                  </Button>
                  <ul>
                    {data.members
                      .filter((member) => member.team_id === team.id)
                      .map((member) => (
                        <li key={member.id}>
                          {member.display_name} ·{' '}
                          {member.role === 'responsible'
                            ? 'Responsable'
                            : 'Miembro'}{' '}
                          ·{' '}
                          {member.status === 'active' ? 'Activo' : 'Archivado'}{' '}
                          <Button
                            disabled={locked || !member.user_id}
                            onClick={() => edit('member', member)}
                          >
                            Editar asignación de {member.display_name}
                          </Button>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
          </article>
        ))}
        <details>
          <summary>Historial organizacional (últimos 200 cambios)</summary>
          <ol>
            {data?.history.map((row) => (
              <li key={row.id}>
                {actionLabels[row.entity_kind] || row.entity_kind}:{' '}
                {row.after_data.name || row.after_data.role} · revisión{' '}
                {row.after_data.revision} · {row.after_data.status} · actor{' '}
                {row.actor_id}
              </li>
            ))}
          </ol>
        </details>
      </Card>
    </div>
  )
}
