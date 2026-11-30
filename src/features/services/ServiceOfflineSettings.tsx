import { useEffect, useState } from 'react'
import { churchRpc } from '../auth/churchRepository'
import { isGlobalAdministrator, useSuiteUser } from '../auth/SuiteAuth'
import type { Annex } from '../auth/AnnexAdministration'
import { Button } from '../../ui/Button'
type Reading = {
  reference: string
  version: string
  text: string
  source: string
}
type Settings = {
  annex_id: string
  revision: number
  rights: string
  credit: string
  readings: Reading[]
}
export function ServiceOfflineSettings({
  churchId,
  serviceId,
}: {
  churchId: string
  serviceId: string
}) {
  const user = useSuiteUser(),
    global = isGlobalAdministrator(user)
  const [annexes, setAnnexes] = useState<Annex[]>([]),
    [saved, setSaved] = useState<Settings | null>(null),
    [annex, setAnnex] = useState(''),
    [rights, setRights] = useState('original'),
    [credit, setCredit] = useState(''),
    [readings, setReadings] = useState<Reading[]>([]),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(false)
  useEffect(() => {
    let active = true
    Promise.all([
      churchRpc<Annex[]>('list_annexes', { p_church_id: churchId }),
      churchRpc<Settings | null>('get_service_offline_settings', {
        p_church_id: churchId,
        p_service_id: serviceId,
      }),
    ])
      .then(([a, b]) => {
        if (active) {
          setAnnexes(a)
          setSaved(b)
          setAnnex(b?.annex_id || '')
          setRights(b?.rights || 'original')
          setCredit(b?.credit || '')
          setReadings(b?.readings || [])
          setLoaded(true)
        }
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [churchId, serviceId])
  async function save() {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await churchRpc<Settings>(
        'save_service_offline_settings',
        {
          p_church_id: churchId,
          p_service_id: serviceId,
          p_annex_id: annex,
          p_rights: rights,
          p_credit: credit,
          p_readings: readings,
          p_expected_revision: saved?.revision || 0,
        },
      )
      setSaved(result)
      setNotice('Paquete autorizado. Ya se puede preparar desde Worship.')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const dirty =
    saved &&
    (saved.annex_id !== annex ||
      saved.rights !== rights ||
      saved.credit !== credit ||
      JSON.stringify(saved.readings) !== JSON.stringify(readings))
  const href = saved
    ? `/offline-service?${new URLSearchParams({ churchId, annexId: saved.annex_id, serviceId })}`
    : ''
  return (
    <section
      className="card form-stack"
      aria-label="Paquete de culto sin conexión"
    >
      <h3>Paquete de culto sin conexión</h3>
      <p>
        Incluye el orden guardado en el servidor, canciones, bosquejos y
        lecturas institucionales. No incluye apuntes personales. Guardá y
        sincronizá primero los cambios del culto.
      </p>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {global && loaded && (
        <>
          <label>
            Anexo del culto
            <select
              value={annex}
              disabled={busy}
              onChange={(e) => setAnnex(e.target.value)}
            >
              <option value="">Asigná un anexo</option>
              {annexes
                .filter((a) => a.status === 'active')
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Autorización de todo el material
            <select
              value={rights}
              disabled={busy}
              onChange={(e) => setRights(e.target.value)}
            >
              <option value="original">Contenido propio</option>
              <option value="authorized">
                Con autorización de uso sin conexión
              </option>
              <option value="public-domain-verified">
                Dominio público verificado
              </option>
            </select>
          </label>
          <label>
            Créditos y constancia de autorización
            <textarea
              value={credit}
              maxLength={2000}
              disabled={busy}
              onChange={(e) => setCredit(e.target.value)}
            />
          </label>
          <h4>Capítulos citados y lecturas complementarias</h4>
          <p>
            Adjuntá el texto completo autorizado que debe estar disponible con
            el bosquejo. En el bosquejo, usá [[biblia:Referencia]] para marcar
            una lectura obligatoria (por ejemplo, [[biblia:Juan 3]]). Su
            referencia debe coincidir con la lectura adjunta; se impedirá una
            descarga incompleta. No se descarga material de terceros
            automáticamente.
          </p>
          {readings.map((reading, index) => (
            <fieldset key={index} disabled={busy}>
              <legend>Lectura {index + 1}</legend>
              {(['reference', 'version', 'source', 'text'] as const).map(
                (field) => (
                  <label key={field}>
                    {
                      {
                        reference: 'Referencia',
                        version: 'Versión',
                        source: 'Fuente y permiso',
                        text: 'Texto completo',
                      }[field]
                    }
                    {field === 'text' ? (
                      <textarea
                        value={reading[field]}
                        maxLength={100000}
                        onChange={(e) =>
                          setReadings((rows) =>
                            rows.map((row, i) =>
                              i === index
                                ? { ...row, [field]: e.target.value }
                                : row,
                            ),
                          )
                        }
                      />
                    ) : (
                      <input
                        value={reading[field]}
                        maxLength={field === 'source' ? 2000 : 160}
                        onChange={(e) =>
                          setReadings((rows) =>
                            rows.map((row, i) =>
                              i === index
                                ? { ...row, [field]: e.target.value }
                                : row,
                            ),
                          )
                        }
                      />
                    )}
                  </label>
                ),
              )}
              <Button
                onClick={() =>
                  setReadings((rows) => rows.filter((_, i) => i !== index))
                }
              >
                Quitar lectura {index + 1}
              </Button>
            </fieldset>
          ))}
          <Button
            disabled={busy || readings.length >= 50}
            onClick={() =>
              setReadings((rows) => [
                ...rows,
                { reference: '', version: '', source: '', text: '' },
              ])
            }
          >
            Agregar lectura complementaria
          </Button>
          <Button
            disabled={
              busy ||
              !annex ||
              !credit.trim() ||
              readings.some((r) =>
                Object.values(r).some((value) => !value.trim()),
              )
            }
            onClick={() => void save()}
          >
            Autorizar paquete del culto
          </Button>
          {dirty && (
            <p role="status">Hay cambios de autorización sin guardar.</p>
          )}
        </>
      )}
      {saved && (
        <a className="button secondary" href={href}>
          Preparar y leer el culto sin conexión en Worship
        </a>
      )}
      {!saved && loaded && !global && (
        <p>
          La administración debe asignar el anexo y autorizar el contenido antes
          de descargar.
        </p>
      )}
    </section>
  )
}
