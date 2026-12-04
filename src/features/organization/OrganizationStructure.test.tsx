import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { OrganizationStructure } from './OrganizationStructure'
import {
  OrganizationError,
  organizationRpc,
  type OrganizationOperation,
} from './organizationRepository'
let user = { id: 'user-a', role: 'admin', email: 'synthetic@example.com' }
vi.mock('../auth/SuiteAuth', () => ({ useSuiteUser: () => user }))
vi.mock('./organizationRepository', async (original) => ({
  ...(await original<typeof import('./organizationRepository')>()),
  organizationRpc: vi.fn(),
}))
const scope = {
  churchId: 'church-a',
  annexId: 'annex-a',
  churchName: 'Iglesia QA',
  annexName: 'Anexo QA',
}
const key = `lvm.organization.pending.v1:${user.id}:${scope.churchId}:${scope.annexId}`
const empty = () => ({
  ministries: [],
  teams: [],
  members: [],
  eligibleMembers: [],
  history: [],
})
beforeEach(() => {
  user = { id: 'user-a', role: 'admin', email: 'synthetic@example.com' }
  vi.resetAllMocks()
  sessionStorage.clear()
  vi.mocked(organizationRpc).mockImplementation(async (_user, name) =>
    name === 'list_organization_scopes'
      ? ([scope] as never)
      : (empty() as never),
  )
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
async function open() {
  render(<OrganizationStructure />)
  await waitFor(() =>
    expect(
      screen.getByLabelText('Ámbito organizacional').querySelectorAll('option')
        .length,
    ).toBe(2),
  )
  fireEvent.change(screen.getByLabelText('Ámbito organizacional'), {
    target: { value: 'church-a:annex-a' },
  })
  await screen.findByLabelText(/^Nombre del ministerio/)
}
const submit = () =>
  fireEvent.submit(
    screen.getByRole('button', { name: 'Guardar registro' }).closest('form')!,
  )

it('hides previous account scopes immediately while the new account authorization is pending', async () => {
  let release!: (value: never) => void
  vi.mocked(organizationRpc).mockImplementation(async (account, name) => {
    if (name === 'list_organization_scopes')
      return account === 'user-a'
        ? ([scope] as never)
        : new Promise((resolve) => {
            release = resolve
          })
    return {
      ...empty(),
      ministries: [
        {
          id: 'old',
          name: 'Private account A ministry',
          status: 'active',
          revision: 1,
        },
      ],
    } as never
  })
  const view = render(<OrganizationStructure />)
  await waitFor(() =>
    expect(
      screen.getByLabelText('Ámbito organizacional').querySelectorAll('option')
        .length,
    ).toBe(2),
  )
  fireEvent.change(screen.getByLabelText('Ámbito organizacional'), {
    target: { value: 'church-a:annex-a' },
  })
  await screen.findByRole('heading', {
    name: 'Private account A ministry · Activo',
  })
  user = { ...user, id: 'user-b' }
  view.rerender(<OrganizationStructure />)
  expect(
    screen.queryByRole('heading', {
      name: 'Private account A ministry · Activo',
    }),
  ).toBeNull()
  expect(
    screen.queryByRole('option', { name: 'Iglesia QA · Anexo QA' }),
  ).toBeNull()
  await waitFor(() => expect(release).toBeTypeOf('function'))
  release([] as never)
})

it('never sends or announces a write when local persistence fails', async () => {
  await open()
  fireEvent.change(screen.getByLabelText(/^Nombre del ministerio/), {
    target: { value: 'Música QA' },
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  submit()
  await screen.findByText(/Falló el almacenamiento local/)
  expect(
    vi
      .mocked(organizationRpc)
      .mock.calls.some((c) => c[1] === 'mutate_organization'),
  ).toBe(false)
  expect(
    screen.queryByText('Cambios guardados y confirmados por el servidor.'),
  ).toBeNull()
})
it('recovers an uncertain request after remount and retries exactly its UUID and payload', async () => {
  let attempts = 0
  const calls: OrganizationOperation[] = []
  vi.mocked(organizationRpc).mockImplementation(async (_user, name, input) => {
    if (name === 'list_organization_scopes') return [scope] as never
    if (name === 'mutate_organization') {
      calls.push(structuredClone(input as OrganizationOperation))
      if (++attempts === 1) throw new TypeError('Failed to fetch')
      return {
        row: {
          id: calls[0].p_entity_id,
          name: 'Música QA',
          status: 'active',
          revision: 1,
        },
      } as never
    }
    return empty() as never
  })
  await open()
  fireEvent.change(screen.getByLabelText(/^Nombre del ministerio/), {
    target: { value: 'Música QA' },
  })
  submit()
  await screen.findByText(/No se pudo confirmar la operación/)
  expect(JSON.parse(sessionStorage.getItem(key)!).p_operation_id).toBe(
    calls[0].p_operation_id,
  )
  cleanup()
  await open()
  expect(screen.getByLabelText(/^Nombre del ministerio/)).toHaveValue(
    'Música QA',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar operación' }))
  await screen.findByText('Cambios guardados y confirmados por el servidor.')
  expect(calls[1]).toEqual(calls[0])
  expect(sessionStorage.getItem(key)).toBeNull()
})
it('keeps local input on409 and creates a new operation only after explicit revision reload', async () => {
  const calls: OrganizationOperation[] = []
  vi.mocked(organizationRpc).mockImplementation(async (_user, name, input) => {
    if (name === 'list_organization_scopes') return [scope] as never
    if (name === 'mutate_organization') {
      calls.push(structuredClone(input as OrganizationOperation))
      if (calls.length === 1)
        throw new OrganizationError('Cambió en otra sesión', 409)
      return {
        row: {
          id: calls[0].p_entity_id,
          name: 'Texto local',
          status: 'active',
          revision: 3,
        },
      } as never
    }
    if (calls.length)
      return {
        ...empty(),
        ministries: [
          {
            id: calls[0].p_entity_id,
            name: 'Texto remoto',
            status: 'active',
            revision: 2,
          },
        ],
      } as never
    return empty() as never
  })
  await open()
  fireEvent.change(screen.getByLabelText(/^Nombre del ministerio/), {
    target: { value: 'Texto local' },
  })
  submit()
  await screen.findByText('Cambió en otra sesión')
  expect(screen.getByLabelText(/^Nombre del ministerio/)).toHaveValue(
    'Texto local',
  )
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Cargar revisión actual y conservar formulario',
    }),
  )
  await screen.findByText(
    'Revisión actual cargada. Revisá y guardá para crear una nueva operación.',
  )
  expect(screen.getByLabelText(/^Nombre del ministerio/)).toHaveValue(
    'Texto local',
  )
  submit()
  await screen.findByText('Cambios guardados y confirmados por el servidor.')
  expect(calls[1].p_expected_revision).toBe(2)
  expect(calls[1].p_operation_id).not.toBe(calls[0].p_operation_id)
})
it('does not expose an old scope response after switching annex', async () => {
  let release!: (value: never) => void
  const other = { ...scope, annexId: 'annex-b', annexName: 'Otro anexo' }
  vi.mocked(organizationRpc).mockImplementation(async (_user, name, input) => {
    if (name === 'list_organization_scopes') return [scope, other] as never
    if ((input as { p_annex_id: string }).p_annex_id === 'annex-a')
      return new Promise((resolve) => {
        release = resolve
      })
    return empty() as never
  })
  render(<OrganizationStructure />)
  await waitFor(() =>
    expect(
      screen.getByLabelText('Ámbito organizacional').querySelectorAll('option')
        .length,
    ).toBe(3),
  )
  fireEvent.change(screen.getByLabelText('Ámbito organizacional'), {
    target: { value: 'church-a:annex-a' },
  })
  await waitFor(() => expect(release).toBeTypeOf('function'))
  fireEvent.change(screen.getByLabelText('Ámbito organizacional'), {
    target: { value: 'church-a:annex-b' },
  })
  await screen.findByLabelText(/^Nombre del ministerio/)
  release({
    ...empty(),
    ministries: [
      {
        id: 'private',
        name: 'Old scope private name',
        status: 'active',
        revision: 1,
      },
    ],
  } as never)
  await waitFor(() =>
    expect(screen.queryByText(/Old scope private name/)).toBeNull(),
  )
})
