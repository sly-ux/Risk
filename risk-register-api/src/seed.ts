import { prisma } from './services/prisma'
import bcrypt from 'bcryptjs'
import type { UserRole } from '@prisma/client'

const programmes = [
  { id: 'prog-it', name: 'Information Technology' },
  { id: 'prog-fin', name: 'Finance' },
] as const

const subProgrammes = [
  { id: 'sub-it-ops', programmeId: 'prog-it', name: 'IT Operations' },
  { id: 'sub-it-sec', programmeId: 'prog-it', name: 'Cyber Security' },
  { id: 'sub-fin-acc', programmeId: 'prog-fin', name: 'Accounting' },
] as const

const units = [
  { id: 'unit-servicedesk', subProgrammeId: 'sub-it-ops', name: 'Service Desk' },
  { id: 'unit-infra', subProgrammeId: 'sub-it-ops', name: 'Infrastructure' },
  { id: 'unit-gov', subProgrammeId: 'sub-it-sec', name: 'Security Governance' },
  { id: 'unit-payroll', subProgrammeId: 'sub-fin-acc', name: 'Payroll' },
] as const

const users = [
  {
    email: 'admin@bcc.local',
    displayName: 'BCC Administrator',
    role: 'ADMIN' as UserRole,
    srNumber: null as string | null,
    password: 'admin1234',
    assignments: [] as const,
  },
  {
    email: 'champion.it@bcc.local',
    displayName: 'Ultimate Risk Champion (IT)',
    role: 'ULTIMATE_RISK_CHAMPION' as UserRole,
    srNumber: 'SR-IT-001',
    password: 'password123',
    assignments: [{ programmeId: 'prog-it' }] as const,
  },
  {
    email: 'accountable.it@bcc.local',
    displayName: 'Accountable Risk Owner (IT)',
    role: 'ACCOUNTABLE_RISK_OWNER' as UserRole,
    srNumber: 'SR-IT-002',
    password: 'password123',
    assignments: [{ programmeId: 'prog-it' }] as const,
  },
  {
    email: 'responsible.sd@bcc.local',
    displayName: 'Responsible Risk Owner (Service Desk)',
    role: 'RESPONSIBLE_RISK_OWNER' as UserRole,
    srNumber: 'SR-IT-003',
    password: 'password123',
    assignments: [{ programmeId: 'prog-it', subProgrammeId: 'sub-it-ops', unitId: 'unit-servicedesk' }] as const,
  },
  {
    email: 'auditor@bcc.local',
    displayName: 'Auditor',
    role: 'AUDITOR' as UserRole,
    srNumber: 'SR-AUD-001',
    password: 'password123',
    assignments: [] as const,
  },
] as const

export async function ensureSeeded() {
  // Programmes
  for (const p of programmes) {
    await prisma.programme.upsert({
      where: { id: p.id },
      create: { id: p.id, name: p.name },
      update: { name: p.name },
    })
  }

  // Sub programmes
  for (const s of subProgrammes) {
    await prisma.subProgramme.upsert({
      where: { id: s.id },
      create: { id: s.id, programmeId: s.programmeId, name: s.name },
      update: { programmeId: s.programmeId, name: s.name },
    })
  }

  // Units
  for (const u of units) {
    await prisma.unit.upsert({
      where: { id: u.id },
      create: { id: u.id, subProgrammeId: u.subProgrammeId, name: u.name },
      update: { subProgrammeId: u.subProgrammeId, name: u.name },
    })
  }

  // Demo users + assignments
  for (const u of users) {
    const passwordHash = await bcrypt.hash(u.password, 10)

    const user = await prisma.user.upsert({
      where: { email: u.email },
      create: {
        email: u.email,
        displayName: u.displayName,
        role: u.role,
        passwordHash,
        srNumber: u.srNumber,
      },
      update: { displayName: u.displayName, role: u.role, passwordHash, srNumber: u.srNumber },
    })

    // Keep assignments in sync (simple approach for seed data).
    await prisma.userAssignment.deleteMany({ where: { userId: user.id } })
    for (const a of u.assignments) {
      await prisma.userAssignment.create({
        data: {
          userId: user.id,
          programmeId: a.programmeId,
          subProgrammeId: 'subProgrammeId' in a ? a.subProgrammeId : null,
          unitId: 'unitId' in a ? a.unitId : null,
        },
      })
    }
  }
}

