import { apiFetch } from './apiClient'
import type { Assignment, Role, User } from '../types'

export type AdminUsersResponse = {
  users: (User & { createdAt: string; updatedAt: string })[]
  assignments: (Assignment & { userId: string })[]
}

type ApiUser = {
  id: string
  email: string
  displayName?: string
  display_name?: string
  role: Role
  srNumber?: string | null
  sr_number?: string | null
  createdAt?: string
  created_at?: string
  updatedAt?: string
  updated_at?: string
}

const normalizeUser = (u: ApiUser): User & { createdAt: string; updatedAt: string } => ({
  id: u.id,
  email: u.email,
  displayName: u.displayName ?? u.display_name ?? '',
  role: u.role,
  srNumber: u.srNumber ?? u.sr_number ?? null,
  createdAt: u.createdAt ?? u.created_at ?? '',
  updatedAt: u.updatedAt ?? u.updated_at ?? '',
})

export async function adminListUsers(): Promise<AdminUsersResponse> {
  const res = await apiFetch('/admin/users')
  const json = (await res.json()) as AdminUsersResponse | ApiUser[]
  if (Array.isArray(json)) {
    return { users: json.map(normalizeUser), assignments: [] }
  }
  return {
    users: (json.users ?? []).map((u) => normalizeUser(u)),
    assignments: json.assignments ?? [],
  }
}

export async function adminCreateUser(input: {
  email: string
  displayName: string
  password: string
  role: Role
  srNumber?: string
  assignments: { programmeId: string; subProgrammeId?: string; unitId?: string }[]
}) {
  const body = {
    email: input.email,
    displayName: input.displayName,
    display_name: input.displayName,
    password: input.password,
    role: input.role,
    ...(input.srNumber ? { srNumber: input.srNumber, sr_number: input.srNumber } : {}),
    assignments: input.assignments,
  }
  const res = await apiFetch('/admin/users', { method: 'POST', body: JSON.stringify(body) })
  const json = (await res.json()) as User | ApiUser | { user: User }
  if ('user' in json && json.user) return { user: normalizeUser(json.user as ApiUser) }
  return { user: normalizeUser(json as ApiUser) }
}

export type ActivityLogEntry = {
  id: string
  createdAt: string
  actorUserId: string
  actorEmail: string
  actorName: string
  actorSrNumber: string | null
  actorRole: Role
  action: string
  registerId: string
  unitId: string
  programmeId?: string | null
  programmeName?: string | null
  subProgrammeId?: string | null
  subProgrammeName?: string | null
  unitName?: string | null
  details: unknown
}

export async function adminListActivityLogs(): Promise<{ logs: ActivityLogEntry[] }> {
  const res = await apiFetch('/admin/logs')
  const json = (await res.json()) as ActivityLogEntry[] | { logs: ActivityLogEntry[] }
  return Array.isArray(json) ? { logs: json } : json
}

export async function adminUpdateUser(
  userId: string,
  input: Partial<{
    displayName: string
    srNumber: string
    role: Role
    password: string
    assignments: { programmeId: string; subProgrammeId?: string; unitId?: string }[]
  }>,
) {
  const res = await apiFetch(`/admin/users/${encodeURIComponent(userId)}`, { method: 'PUT', body: JSON.stringify(input) })
  return (await res.json()) as { user: User }
}

export async function adminDeleteUser(userId: string) {
  await apiFetch(`/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' })
}

