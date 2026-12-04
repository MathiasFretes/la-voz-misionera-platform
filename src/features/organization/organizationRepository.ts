export type OrganizationScope = {
  churchId: string
  churchName: string
  annexId: string
  annexName: string
}
export type OrganizationRow = {
  id: string
  name?: string
  status: 'active' | 'archived'
  revision: number
  ministry_id?: string
  team_id?: string
  user_id?: string
  display_name?: string
  role?: 'member' | 'responsible'
}
export type OrganizationData = {
  ministries: OrganizationRow[]
  teams: OrganizationRow[]
  members: OrganizationRow[]
  eligibleMembers: { user_id: string; display_name: string }[]
  history: {
    id: number
    actor_id: string
    entity_kind: string
    after_data: OrganizationRow
    created_at: string
  }[]
}
export type OrganizationOperation = {
  p_church_id: string
  p_annex_id: string
  p_operation_id: string
  p_action: string
  p_entity_id: string
  p_expected_revision: number
  p_payload: Record<string, string>
  p_team_revision: number | null
}
export class OrganizationError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}
export async function organizationRpc<T>(
  userId: string,
  name: string,
  input: unknown = {},
): Promise<T> {
  const response = await fetch(`/api/data/rpc/${name}`, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-LVM-Account': userId },
    body: JSON.stringify(input),
  })
  const body = await response.json()
  if (!response.ok)
    throw new OrganizationError(
      response.status === 401
        ? 'Tu sesión venció. Volvé a ingresar.'
        : response.status === 403
          ? 'No tenés permiso para administrar este ámbito.'
          : body.message || 'No se pudo actualizar la organización.',
      response.status,
    )
  return body
}
