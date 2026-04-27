export type Role =
  | 'ADMIN'
  | 'ULTIMATE_RISK_CHAMPION'
  | 'RISK_CHAMPION'
  | 'ACCOUNTABLE_RISK_OWNER'
  | 'RESPONSIBLE_RISK_OWNER'
  | 'AUDITOR'

export type Assignment = {
  id: string
  programmeId: string
  subProgrammeId: string | null
  unitId: string | null
}

export type User = {
  id: string
  email: string
  displayName: string
  role: Role
  /** Unique staff / SR reference; not used for administrator accounts. */
  srNumber?: string | null
}

export type Programme = { id: string; name: string }
export type SubProgramme = { id: string; programmeId: string; name: string }
export type Unit = { id: string; subProgrammeId: string; name: string }

export type RiskRegisterRow = Record<string, string>

export const RISK_REGISTER_COLUMNS = [
  'Objective',
  'Risk Title',
  'Risk Description',
  'Contributing Factor',
  'Risk Effect',
  'Existing Control',
  'Risk Likelihood',
  'Risk Impact',
  'Risk Rating',
  'Risk Indicator',
  'Risk Response Strategy',
  'Target Date',
  'Actions Required',
  'Actions Taken',
  'Action Date',
] as const

