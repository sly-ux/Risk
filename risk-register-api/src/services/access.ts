import type { UserRole } from '@prisma/client'
import { prisma } from './prisma'

export async function listAccessibleUnitIds(userId: string, role: UserRole): Promise<string[]> {
  if (role === 'ADMIN' || role === 'AUDITOR') {
    const all = await prisma.unit.findMany({ select: { id: true } })
    return all.map((u) => u.id)
  }

  const assignments = await prisma.userAssignment.findMany({
    where: { userId },
    select: { programmeId: true, subProgrammeId: true, unitId: true },
  })

  if (role === 'RESPONSIBLE_RISK_OWNER') {
    return assignments.map((a) => a.unitId).filter((id): id is string => Boolean(id))
  }

  // Programme-scoped roles.
  const programmeIds = assignments.map((a) => a.programmeId)
  if (programmeIds.length === 0) return []

  const units = await prisma.unit.findMany({
    where: { subProgramme: { programmeId: { in: programmeIds } } },
    select: { id: true },
  })

  return units.map((u) => u.id)
}

