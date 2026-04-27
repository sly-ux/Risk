import { apiFetch } from './apiClient'

export type UnitOwnersResponse = {
  unit: { id: string; name: string }
  programme: { id: string; name: string }
  subProgramme: { id: string; name: string }
  owners: {
    responsible: { id: string; displayName: string; srNumber: string | null }[]
    accountable: { id: string; displayName: string; srNumber: string | null }[]
    ultimate: { id: string; displayName: string; srNumber: string | null }[]
  }
}

export async function fetchUnitOwners(unitId: string): Promise<UnitOwnersResponse> {
  const res = await apiFetch(`/org/unit-owners?unitId=${encodeURIComponent(unitId)}`)
  return (await res.json()) as UnitOwnersResponse
}

