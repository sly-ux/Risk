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

export async function listRegisters(unitId: string, status?: RegisterStatus): Promise<StoredRegister[]> {
  const params = new URLSearchParams({ unitId })
  if (status) params.set('status', status)
  const res = await apiFetch(`/registers?${params.toString()}`)
  return (await res.json()) as StoredRegister[]
}

export async function getRegister(registerId: string): Promise<StoredRegister | null> {
  try {
    const res = await apiFetch(`/registers/${encodeURIComponent(registerId)}`)
    return (await res.json()) as StoredRegister
  } catch {
    return null
  }
}

export async function upsertRegister(input: Omit<StoredRegister, 'updatedAt'>): Promise<StoredRegister> {
  const res = await apiFetch(`/registers/${encodeURIComponent(input.id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
  return (await res.json()) as StoredRegister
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

