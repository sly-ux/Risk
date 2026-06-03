import { RISK_REGISTER_COLUMNS, type RiskRegisterRow } from '../types'
import { apiFetch } from './apiClient'

export type RegisterStatus = 'draft' | 'finalized'

export type StoredRegister = {
  id: string
  unitId: string
  status: RegisterStatus
  title: string
  updatedAt: string
  rows: RiskRegisterRow[]
}

type ApiStoredRegister = {
  id: string
  unitId?: string
  unit_id?: string
  status: RegisterStatus
  title: string
  updatedAt?: string
  updated_at?: string
  rows: RiskRegisterRow[]
}

function normalizeRegister(r: ApiStoredRegister): StoredRegister {
  const updated = r.updatedAt ?? r.updated_at ?? new Date().toISOString()
  return {
    id: r.id,
    unitId: r.unitId ?? r.unit_id ?? '',
    status: r.status,
    title: r.title,
    updatedAt: typeof updated === 'string' ? updated : new Date(updated).toISOString(),
    rows: r.rows ?? [],
  }
}

export async function listRegisters(unitId: string, status?: RegisterStatus): Promise<StoredRegister[]> {
  const params = new URLSearchParams({ unitId })
  if (status) params.set('status', status)
  const res = await apiFetch(`/registers?${params.toString()}`)
  const json = (await res.json()) as ApiStoredRegister[]
  return json.map(normalizeRegister)
}

export async function getRegister(registerId: string): Promise<StoredRegister | null> {
  try {
    const res = await apiFetch(`/registers/${encodeURIComponent(registerId)}`)
    return normalizeRegister((await res.json()) as ApiStoredRegister)
  } catch {
    return null
  }
}

export async function upsertRegister(input: Omit<StoredRegister, 'updatedAt'>): Promise<StoredRegister> {
  const res = await apiFetch(`/registers/${encodeURIComponent(input.id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
  return normalizeRegister((await res.json()) as ApiStoredRegister)
}

export async function createEmptyDraft(unitId: string): Promise<StoredRegister> {
  const id = `draft_${unitId}_${Date.now()}`
  const emptyRow: RiskRegisterRow = Object.fromEntries(RISK_REGISTER_COLUMNS.map((c) => [c, ''])) as RiskRegisterRow

  return await upsertRegister({
    id,
    unitId,
    status: 'draft',
    title: 'New draft',
    rows: [emptyRow],
  })
}

