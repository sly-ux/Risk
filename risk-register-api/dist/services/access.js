"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listAccessibleUnitIds = listAccessibleUnitIds;
const prisma_1 = require("./prisma");
async function listAccessibleUnitIds(userId, role) {
    if (role === 'ADMIN' || role === 'AUDITOR') {
        const all = await prisma_1.prisma.unit.findMany({ select: { id: true } });
        return all.map((u) => u.id);
    }
    const assignments = await prisma_1.prisma.userAssignment.findMany({
        where: { userId },
        select: { programmeId: true, subProgrammeId: true, unitId: true },
    });
    if (role === 'RESPONSIBLE_RISK_OWNER') {
        return assignments.map((a) => a.unitId).filter((id) => Boolean(id));
    }
    // Programme-scoped roles.
    const programmeIds = assignments.map((a) => a.programmeId);
    if (programmeIds.length === 0)
        return [];
    const units = await prisma_1.prisma.unit.findMany({
        where: { subProgramme: { programmeId: { in: programmeIds } } },
        select: { id: true },
    });
    return units.map((u) => u.id);
}
