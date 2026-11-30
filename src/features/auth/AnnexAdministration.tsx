import { useEffect, useState } from 'react'
import { churchRpc, type ChurchMember } from './churchRepository'
import { Button } from '../../ui/Button'
export type Annex = {
  id: string
  church_id: string
  name: string
  status: 'active' | 'suspended'
  revision: number
}
type Member = { user_id: string; status: string; revision: number }
export function AnnexAdministration({ churchId }: { churchId: string }) {
  const [annexes, setAnnexes] = useState<Annex[]>([]),
    [members, setMembers] = useState<Member[]>([]),
    [people, setPeople] = useState<ChurchMember[]>([])
  const [selected, setSelected] = useState(''),
    [name, setName] = useState(''),
    [status, setStatus] = useState('active'),
    [person, setPerson] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [version, setVersion] = useState(0),
    [newId, setNewId] = useState(() => crypto.randomUUID()),
    [membersFor, setMembersFor] = useState('')
  useEffect(() => {
    let active = true
    Promise.all([
      churchRpc<Annex[]>('list_annexes', { p_church_id: churchId }),
      churchRpc<ChurchMember[]>('list_church_memberships', {
        p_church_id: churchId,
      }),
    ])
      .then(([a, p]) => {
        if (active) {
          setAnnexes(a)
          setPeople(p)
        }
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [churchId, version])
  useEffect(() => {
    let active = true
    if (selected)
      churchRpc<Member[]>('list_annex_memberships', {
        p_church_id: churchId,
        p_annex_id: selected,
      })
        .then((m) => {
          if (active) {
            setMembers(m)
            setMembersFor(selected)
          }
        })
        .catch((e) => {
          if (active) setError(e.message)
        })
    return () => {
      active = false
    }
  }, [churchId, selected, version])
  async function action(run: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await run()
      setVersion((v) => v + 1)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const annex = annexes.find((a) => a.id === selected)
  const currentMembers = membersFor === selected ? members : []
  return (
    <section className="card form-stack" aria-label="Anexos">
      <h3>Anexos y acceso al culto</h3>
      <p>
        Los anexos pertenecen a esta iglesia. Un miembro necesita también una
        membresía activa de iglesia. Los administradores globales conservan
        acceso institucional.
      </p>
      {error && <p role="alert">{error}</p>}
      <Button disabled={busy} onClick={() => setVersion((value) => value + 1)}>
        Actualizar anexos
      </Button>
      <label>
        Anexo
        <select
          value={selected}
          disabled={busy}
          onChange={(e) => {
            const id = e.target.value,
              a = annexes.find((row) => row.id === id)
            setSelected(id)
            setName(a?.name || '')
            setStatus(a?.status || 'active')
            setPerson('')
            setError('')
          }}
        >
          <option value="">Nuevo anexo</option>
          {annexes.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {a.status === 'active' ? 'Activo' : 'Suspendido'}
            </option>
          ))}
        </select>
      </label>
      <label>
        Nombre del anexo
        <input
          value={name}
          maxLength={160}
          disabled={busy}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        Estado del anexo
        <select
          value={status}
          disabled={busy}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="active">Activo</option>
          <option value="suspended">Suspendido</option>
        </select>
      </label>
      <Button
        disabled={busy || !name.trim()}
        onClick={() =>
          void action(async () => {
            const saved = await churchRpc<Annex>('save_annex', {
              p_church_id: churchId,
              p_id: selected || newId,
              p_name: name,
              p_status: status,
              p_expected_revision: annex?.revision || 0,
            })
            setSelected(saved.id)
            setNewId(crypto.randomUUID())
          })
        }
      >
        Guardar anexo
      </Button>
      {selected && (
        <>
          <label>
            Miembro del anexo
            <select
              value={person}
              disabled={busy}
              onChange={(e) => setPerson(e.target.value)}
            >
              <option value="">Elegí un miembro de iglesia</option>
              {people.map((p) => (
                <option key={p.user_id} value={p.user_id}>
                  {p.display_name || p.user_id}
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            {(['active', 'suspended'] as const).map((next) => (
              <Button
                key={next}
                disabled={busy || !person || membersFor !== selected}
                onClick={() =>
                  void action(() =>
                    churchRpc('save_annex_membership', {
                      p_church_id: churchId,
                      p_annex_id: selected,
                      p_user_id: person,
                      p_status: next,
                      p_expected_revision:
                        currentMembers.find((m) => m.user_id === person)
                          ?.revision || 0,
                    }),
                  )
                }
              >
                {next === 'active'
                  ? 'Autorizar en este anexo'
                  : 'Suspender en este anexo'}
              </Button>
            ))}
          </div>
          <ul>
            {currentMembers.map((m) => (
              <li key={m.user_id}>
                {people.find((p) => p.user_id === m.user_id)?.display_name ||
                  m.user_id}{' '}
                · {m.status === 'active' ? 'Activo' : 'Suspendido'}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
