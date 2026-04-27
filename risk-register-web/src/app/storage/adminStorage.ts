import { apiFetch } from './apiClient'
import type { Assignment, Role, User } from '../types'

export type AdminUsersResponse = {
  users: (User & { createdAt: string; updatedAt: string })[]
  assignments: (Assignment & { userId: string })[]
}

export async function adminListUsers(): Promise<AdminUsersResponse> {
  const res = await apiFetch('/admin/users')
  return (await res.json()) as AdminUsersResponse
}

export async function adminCreateUser(input: {
  email: string
  displayName: string
  password: string
  role: Role
  srNumber?: string
  assignments: { programmeId: string; subProgrammeId?: string; unitId?: string }[]
}) {
  const res = await apiFetch('/admin/users', { method: 'POST', body: JSON.stringify(input) })
  return (await res.json()) as { user: User }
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
  const res = await apiFetch('/admin/activity-logs')
  return (await res.json()) as { logs: ActivityLogEntry[] }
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

