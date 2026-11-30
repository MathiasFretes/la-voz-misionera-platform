import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react'
import { ServiceOfflineSettings } from './ServiceOfflineSettings'
import { churchRpc } from '../auth/churchRepository'
const state = vi.hoisted(() => ({ role: 'admin' }))
vi.mock('../auth/churchRepository', () => ({ churchRpc: vi.fn() }))
vi.mock('../auth/SuiteAuth', () => ({
  useSuiteUser: () => ({ id: 'user', role: state.role }),
  isGlobalAdministrator: () => state.role === 'admin',
}))
const settings = {
  annex_id: 'annex-a',
  revision: 4,
  rights: 'original',
  credit: 'Autoría institucional',
  readings: [],
}
afterEach(cleanup)
beforeEach(() => {
  vi.clearAllMocks()
  state.role = 'admin'
  vi.mocked(churchRpc).mockImplementation(async (name) => {
    if (name === 'list_annexes')
      return [
        { id: 'annex-a', name: 'Central', status: 'active' },
        { id: 'annex-b', name: 'Norte', status: 'active' },
      ] as never
    if (name === 'get_service_offline_settings') return settings as never
    return { ...settings, revision: 5 } as never
  })
})
describe('Service offline publication settings', () => {
  it('uses the server assignment in the Worship link and preserves edits after a revision conflict', async () => {
    render(<ServiceOfflineSettings churchId="church" serviceId="service" />)
    const select = await screen.findByLabelText('Anexo del culto')
    fireEvent.change(select, { target: { value: 'annex-b' } })
    fireEvent.change(
      screen.getByLabelText('Créditos y constancia de autorización'),
      { target: { value: 'Nuevo permiso de uso' } },
    )
    expect(
      screen.getByRole('link', { name: /Preparar y leer/ }),
    ).toHaveAttribute(
      'href',
      '/offline-service?churchId=church&annexId=annex-a&serviceId=service',
    )
    vi.mocked(churchRpc).mockRejectedValueOnce(
      new Error('La asignación cambió. Actualizá.'),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Autorizar paquete del culto' }),
    )
    await screen.findByRole('alert')
    expect(churchRpc).toHaveBeenLastCalledWith(
      'save_service_offline_settings',
      expect.objectContaining({
        p_church_id: 'church',
        p_service_id: 'service',
        p_annex_id: 'annex-b',
        p_expected_revision: 4,
        p_credit: 'Nuevo permiso de uso',
      }),
    )
    expect(
      screen.getByLabelText('Créditos y constancia de autorización'),
    ).toHaveValue('Nuevo permiso de uso')
    expect(select).toHaveValue('annex-b')
  })
  it('lets a member open the assigned package without exposing administrative controls', async () => {
    state.role = 'user'
    render(<ServiceOfflineSettings churchId="church" serviceId="service" />)
    await screen.findByRole('link', { name: /Preparar y leer/ })
    expect(
      screen.queryByRole('button', { name: 'Autorizar paquete del culto' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Anexo del culto')).not.toBeInTheDocument()
    expect(churchRpc).not.toHaveBeenCalledWith(
      'save_service_offline_settings',
      expect.anything(),
    )
  })
  it('requires complete authorized supplementary readings before allowing publication', async () => {
    render(<ServiceOfflineSettings churchId="church" serviceId="service" />)
    await screen.findByLabelText('Anexo del culto')
    fireEvent.click(
      screen.getByRole('button', { name: 'Agregar lectura complementaria' }),
    )
    expect(
      screen.getByRole('button', { name: 'Autorizar paquete del culto' }),
    ).toBeDisabled()
    for (const [label, value] of [
      ['Referencia', 'Juan 3'],
      ['Versión', 'Original QA'],
      ['Fuente y permiso', 'Material de prueba autorizado'],
      ['Texto completo', 'Texto íntegro de capítulo para QA.'],
    ])
      fireEvent.change(screen.getByLabelText(label), { target: { value } })
    fireEvent.click(
      screen.getByRole('button', { name: 'Autorizar paquete del culto' }),
    )
    await waitFor(() =>
      expect(churchRpc).toHaveBeenCalledWith(
        'save_service_offline_settings',
        expect.objectContaining({
          p_readings: [
            {
              reference: 'Juan 3',
              version: 'Original QA',
              source: 'Material de prueba autorizado',
              text: 'Texto íntegro de capítulo para QA.',
            },
          ],
        }),
      ),
    )
  })
})
