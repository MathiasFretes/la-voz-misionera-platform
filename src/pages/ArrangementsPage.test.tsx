import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { ArrangementsPage } from './ArrangementsPage'
import {
  ArrangementError,
  arrangementVersions,
  listArrangements,
  saveArrangement,
  searchArrangementSongs,
  type Arrangement,
} from '../features/content/arrangementRepository'

const state = vi.hoisted(() => ({
  user: 'account-a',
  church: 'church-a',
  canEdit: true,
}))
vi.mock('../features/auth/SuiteAuth', () => ({
  useSuiteUser: () => ({ id: state.user }),
}))
vi.mock('../features/services/PlanningContext', () => ({
  usePlanning: () => ({ selected: state.church, canEdit: state.canEdit }),
}))
vi.mock('../features/auth/churchRepository', () => ({
  churchRpc: vi.fn(async () => [
    { id: 'annex-a', name: 'Central', status: 'active' },
    { id: 'annex-b', name: 'Norte', status: 'active' },
  ]),
}))
vi.mock('../features/content/arrangementRepository', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../features/content/arrangementRepository')
    >()
  return {
    ...actual,
    listArrangements: vi.fn(),
    saveArrangement: vi.fn(),
    arrangementVersions: vi.fn(),
    searchArrangementSongs: vi.fn(),
  }
})
const row: Arrangement = {
  id: 'arrangement-a',
  sourceSongId: 'song-a',
  revision: 1,
  canEdit: true,
  document: {
    name: 'Acústico',
    genre: 'Adoración',
    preparation: 'new',
    links: [],
    song: {
      songId: 'song-a',
      title: 'Original QA',
      key: 'G',
      arrangement: [1],
      sections: [
        {
          kind: 'verse',
          label: 'Estrofa',
          lines: [
            { text: 'Cantamos juntos', chords: [{ symbol: 'G/B', index: 0 }] },
          ],
        },
      ],
    },
  },
}
beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  state.user = 'account-a'
  state.church = 'church-a'
  state.canEdit = true
  vi.mocked(listArrangements).mockImplementation(async (scope) =>
    scope.annexId === 'annex-a' ? [structuredClone(row)] : [],
  )
  vi.mocked(arrangementVersions).mockResolvedValue([structuredClone(row)])
  vi.mocked(searchArrangementSongs).mockResolvedValue([])
  vi.mocked(saveArrangement).mockResolvedValue({ ...row, revision: 2 })
})
afterEach(cleanup)
async function openEditor() {
  fireEvent.change(await screen.findByLabelText('Anexo'), {
    target: { value: 'annex-a' },
  })
  fireEvent.click(
    await screen.findByRole('button', { name: 'Editar Acústico' }),
  )
  await waitFor(() =>
    expect(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
    ).not.toBeDisabled(),
  )
}

describe('scoped arrangement editor', () => {
  it('allows correcting a rejected document without losing the local draft', async () => {
    vi.mocked(saveArrangement).mockRejectedValueOnce(
      new ArrangementError(400, 'Contenido inválido'),
    )
    render(<ArrangementsPage />)
    await openEditor()
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar nueva versión' }),
    )
    await screen.findByText('Contenido inválido')
    expect(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
    ).not.toBeDisabled()
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
      { target: { value: 'Arreglo corregido' } },
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar nueva versión' }),
    )
    await waitFor(() => expect(saveArrangement).toHaveBeenCalledTimes(2))
    expect(vi.mocked(saveArrangement).mock.calls[1][1].document.name).toBe(
      'Arreglo corregido',
    )
    expect(vi.mocked(saveArrangement).mock.calls[1][1].id).not.toBe(
      vi.mocked(saveArrangement).mock.calls[0][1].id,
    )
  })
  it('recovers a local revision draft after closing/reopening and separates annexes', async () => {
    render(<ArrangementsPage />)
    await openEditor()
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
      {
        target: { value: 'Mi revisión pendiente' },
      },
    )
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar editor' }))
    fireEvent.change(screen.getByLabelText('Anexo'), {
      target: { value: 'annex-b' },
    })
    expect(
      screen.queryByDisplayValue('Mi revisión pendiente'),
    ).not.toBeInTheDocument()
    await screen.findByText('No hay arreglos que coincidan en este anexo.')
    await openEditor()
    expect(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
    ).toHaveValue('Mi revisión pendiente')
  })

  it('retries the exact UUID/document after an uncertain response and confirms only once', async () => {
    vi.mocked(saveArrangement).mockRejectedValueOnce(
      new ArrangementError(0, 'Respuesta no confirmada'),
    )
    render(<ArrangementsPage />)
    await openEditor()
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
      {
        target: { value: 'Revisión musical' },
      },
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar nueva versión' }),
    )
    await screen.findByText('Respuesta no confirmada')
    expect(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
    ).toBeDisabled()
    const [scope, operation] = vi.mocked(saveArrangement).mock.calls[0]
    expect(scope).toEqual({
      userId: 'account-a',
      churchId: 'church-a',
      annexId: 'annex-a',
    })
    expect(operation.revision).toBe(1)
    expect(operation.document.song).toEqual(row.document.song)
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar guardado' }))
    await screen.findByText(
      'Nueva versión guardada. Los cultos aprobados conservan su versión anterior.',
    )
    expect(vi.mocked(saveArrangement).mock.calls[1][1]).toEqual(operation)
  })

  it('retains a 409 draft until an explicit history choice and uses the latest base revision', async () => {
    vi.mocked(saveArrangement).mockRejectedValueOnce(
      new ArrangementError(409, 'Conflicto real'),
    )
    vi.mocked(arrangementVersions).mockResolvedValue([
      { ...row, revision: 2 },
      row,
    ])
    render(<ArrangementsPage />)
    await openEditor()
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
      {
        target: { value: 'Edición conservada' },
      },
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar nueva versión' }),
    )
    await screen.findByText('Conflicto real')
    expect(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
    ).toHaveValue('Edición conservada')
    expect(
      screen.getByRole('button', { name: 'Reintentar guardado' }),
    ).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Consultar historial' }))
    fireEvent.click(await screen.findByText('Versión 1 · Acústico · Nueva'))
    fireEvent.click(
      screen.getByRole('button', { name: 'Preparar revisión desde versión 1' }),
    )
    expect(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
    ).toHaveValue('Acústico')
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar nueva versión' }),
    )
    await waitFor(() => expect(saveArrangement).toHaveBeenCalledTimes(2))
    expect(vi.mocked(saveArrangement).mock.calls[1][1].revision).toBe(2)
    expect(vi.mocked(saveArrangement).mock.calls[1][1].id).not.toBe(
      vi.mocked(saveArrangement).mock.calls[0][1].id,
    )
  })

  it('does not reuse the previous account draft after switching account', async () => {
    const view = render(<ArrangementsPage />)
    await openEditor()
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
      {
        target: { value: 'Cuenta anterior' },
      },
    )
    state.user = 'account-b'
    view.rerender(<ArrangementsPage />)
    await openEditor()
    expect(
      screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
    ).toHaveValue('Acústico')
  })

  it('does not send a mutation if durable pending-operation persistence fails', async () => {
    render(<ArrangementsPage />)
    await openEditor()
    const spy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('Disco lleno')
      })
    try {
      fireEvent.change(
        screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
        {
          target: { value: 'Copia sin disco' },
        },
      )
      await screen.findByText(/No se pudo guardar la copia local/)
      expect(
        screen.getByRole('button', { name: 'Guardar nueva versión' }),
      ).toBeDisabled()
      expect(saveArrangement).not.toHaveBeenCalled()
      expect(
        screen.getByRole('textbox', { name: 'Nombre del arreglo' }),
      ).toHaveValue('Copia sin disco')
    } finally {
      spy.mockRestore()
    }
  })

  it('shows history without editing controls for read-only membership', async () => {
    state.canEdit = false
    render(<ArrangementsPage />)
    fireEvent.change(await screen.findByLabelText('Anexo'), {
      target: { value: 'annex-a' },
    })
    await screen.findByRole('button', { name: 'Ver versiones de Acústico' })
    expect(
      screen.queryByRole('button', { name: 'Editar Acústico' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText('Buscar canción por título'),
    ).not.toBeInTheDocument()
  })
})
