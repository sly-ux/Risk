import { apiFetch } from './apiClient'

export type OrgTreeProgramme = {
  id: string
  name: string
  subProgrammes: {
    id: string
    programmeId: string
    name: string
    units: { id: string; subProgrammeId: string; name: string }[]
  }[]
}

export async function fetchOrgTree(): Promise<OrgTreeProgramme[]> {
  const res = await apiFetch('/org/tree')
  return (await res.json()) as OrgTreeProgramme[]
}

