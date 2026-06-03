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

type ApiOwner = {
  id: string
  displayName?: string
  display_name?: string
  srNumber?: string | null
  sr_number?: string | null
}

type ApiUnitOwnersResponse = {
  unit: { id: string; name: string }
  programme: { id: string; name: string }
  subProgramme?: { id: string; name: string }
  sub_programme?: { id: string; name: string }
  owners: {
    responsible?: ApiOwner[]
    accountable?: ApiOwner[]
    ultimate?: ApiOwner[]
  }
}

function normalizeOwner(o: ApiOwner) {
  return {
    id: o.id,
    displayName: o.displayName ?? o.display_name ?? '',
    srNumber: o.srNumber ?? o.sr_number ?? null,
  }
}

function normalizeUnitOwners(raw: ApiUnitOwnersResponse): UnitOwnersResponse {
  const sub = raw.subProgramme ?? raw.sub_programme ?? { id: '', name: 'N/A' }
  return {
    unit: raw.unit,
    programme: raw.programme,
    subProgramme: sub,
    owners: {
      responsible: (raw.owners.responsible ?? []).map(normalizeOwner),
      accountable: (raw.owners.accountable ?? []).map(normalizeOwner),
      ultimate: (raw.owners.ultimate ?? []).map(normalizeOwner),
    },
  }
}

export async function fetchUnitOwners(unitId: string): Promise<UnitOwnersResponse> {
  const res = await apiFetch(`/org/unit-owners?unitId=${encodeURIComponent(unitId)}`)
  const json = (await res.json()) as ApiUnitOwnersResponse
  return normalizeUnitOwners(json)
}
