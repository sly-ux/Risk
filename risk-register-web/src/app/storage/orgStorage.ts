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

type ApiOrgUnit = {
  id: string
  name: string
  subProgrammeId?: string
  sub_programme_id?: string
}

type ApiOrgSubProgramme = {
  id: string
  name: string
  programmeId?: string
  programme_id?: string
  units?: ApiOrgUnit[]
}

type ApiOrgProgramme = {
  id: string
  name: string
  subProgrammes?: ApiOrgSubProgramme[]
  sub_programmes?: ApiOrgSubProgramme[]
}

function normalizeOrgTree(raw: ApiOrgProgramme[]): OrgTreeProgramme[] {
  return raw.map((p) => {
    const subs = p.subProgrammes ?? p.sub_programmes ?? []
    return {
      id: p.id,
      name: p.name,
      subProgrammes: subs.map((s) => ({
        id: s.id,
        programmeId: s.programmeId ?? s.programme_id ?? '',
        name: s.name,
        units: (s.units ?? []).map((u) => ({
          id: u.id,
          subProgrammeId: u.subProgrammeId ?? u.sub_programme_id ?? s.id,
          name: u.name,
        })),
      })),
    }
  })
}

export async function fetchOrgTree(): Promise<OrgTreeProgramme[]> {
  const res = await apiFetch('/org/tree')
  const json = (await res.json()) as ApiOrgProgramme[]
  return normalizeOrgTree(json)
}

export async function adminCreateProgramme(input: { name: string; id?: string }) {
  const res = await apiFetch('/admin/org/programmes', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return (await res.json()) as { id: string; name: string }
}

export async function adminCreateSubProgramme(input: { name: string; programmeId: string; id?: string }) {
  const res = await apiFetch('/admin/org/sub-programmes', {
    method: 'POST',
    body: JSON.stringify({
      name: input.name,
      programmeId: input.programmeId,
      programme_id: input.programmeId,
      ...(input.id ? { id: input.id } : {}),
    }),
  })
  return (await res.json()) as { id: string; name: string; programmeId?: string; programme_id?: string }
}

export async function adminCreateUnit(input: { name: string; subProgrammeId: string; id?: string }) {
  const res = await apiFetch('/admin/org/units', {
    method: 'POST',
    body: JSON.stringify({
      name: input.name,
      subProgrammeId: input.subProgrammeId,
      sub_programme_id: input.subProgrammeId,
      ...(input.id ? { id: input.id } : {}),
    }),
  })
  return (await res.json()) as { id: string; name: string; subProgrammeId?: string; sub_programme_id?: string }
}

export async function adminUpdateProgramme(id: string, input: { name: string }) {
  const res = await apiFetch(`/admin/org/programmes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
  return (await res.json()) as { id: string; name: string }
}

export async function adminDeleteProgramme(id: string) {
  await apiFetch(`/admin/org/programmes/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function adminUpdateSubProgramme(id: string, input: { name: string; programmeId?: string }) {
  const res = await apiFetch(`/admin/org/sub-programmes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({
      name: input.name,
      ...(input.programmeId ? { programmeId: input.programmeId, programme_id: input.programmeId } : {}),
    }),
  })
  return (await res.json()) as { id: string; name: string; programme_id?: string }
}

export async function adminDeleteSubProgramme(id: string) {
  await apiFetch(`/admin/org/sub-programmes/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function adminUpdateUnit(id: string, input: { name: string; subProgrammeId?: string }) {
  const res = await apiFetch(`/admin/org/units/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({
      name: input.name,
      ...(input.subProgrammeId ? { subProgrammeId: input.subProgrammeId, sub_programme_id: input.subProgrammeId } : {}),
    }),
  })
  return (await res.json()) as { id: string; name: string; sub_programme_id?: string }
}

export async function adminDeleteUnit(id: string) {
  await apiFetch(`/admin/org/units/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

