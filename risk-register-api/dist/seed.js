"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureSeeded = ensureSeeded;
const prisma_1 = require("./services/prisma");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const programmes = [
    { id: 'prog-it', name: 'Information Technology' },
    { id: 'prog-fin', name: 'Finance' },
];
const subProgrammes = [
    { id: 'sub-it-ops', programmeId: 'prog-it', name: 'IT Operations' },
    { id: 'sub-it-sec', programmeId: 'prog-it', name: 'Cyber Security' },
    { id: 'sub-fin-acc', programmeId: 'prog-fin', name: 'Accounting' },
];
const units = [
    { id: 'unit-servicedesk', subProgrammeId: 'sub-it-ops', name: 'Service Desk' },
    { id: 'unit-infra', subProgrammeId: 'sub-it-ops', name: 'Infrastructure' },
    { id: 'unit-gov', subProgrammeId: 'sub-it-sec', name: 'Security Governance' },
    { id: 'unit-payroll', subProgrammeId: 'sub-fin-acc', name: 'Payroll' },
];
const users = [
    {
        email: 'admin@bcc.local',
        displayName: 'BCC Administrator',
        role: 'ADMIN',
        srNumber: null,
        password: 'admin1234',
        assignments: [],
    },
    {
        email: 'champion.it@bcc.local',
        displayName: 'Ultimate Risk Champion (IT)',
        role: 'ULTIMATE_RISK_CHAMPION',
        srNumber: 'SR-IT-001',
        password: 'password123',
        assignments: [{ programmeId: 'prog-it' }],
    },
    {
        email: 'accountable.it@bcc.local',
        displayName: 'Accountable Risk Owner (IT)',
        role: 'ACCOUNTABLE_RISK_OWNER',
        srNumber: 'SR-IT-002',
        password: 'password123',
        assignments: [{ programmeId: 'prog-it' }],
    },
    {
        email: 'responsible.sd@bcc.local',
        displayName: 'Responsible Risk Owner (Service Desk)',
        role: 'RESPONSIBLE_RISK_OWNER',
        srNumber: 'SR-IT-003',
        password: 'password123',
        assignments: [{ programmeId: 'prog-it', subProgrammeId: 'sub-it-ops', unitId: 'unit-servicedesk' }],
    },
    {
        email: 'auditor@bcc.local',
        displayName: 'Auditor',
        role: 'AUDITOR',
        srNumber: 'SR-AUD-001',
        password: 'password123',
        assignments: [],
    },
];
async function ensureSeeded() {
    // Programmes
    for (const p of programmes) {
        await prisma_1.prisma.programme.upsert({
            where: { id: p.id },
            create: { id: p.id, name: p.name },
            update: { name: p.name },
        });
    }
    // Sub programmes
    for (const s of subProgrammes) {
        await prisma_1.prisma.subProgramme.upsert({
            where: { id: s.id },
            create: { id: s.id, programmeId: s.programmeId, name: s.name },
            update: { programmeId: s.programmeId, name: s.name },
        });
    }
    // Units
    for (const u of units) {
        await prisma_1.prisma.unit.upsert({
            where: { id: u.id },
            create: { id: u.id, subProgrammeId: u.subProgrammeId, name: u.name },
            update: { subProgrammeId: u.subProgrammeId, name: u.name },
        });
    }
    // Demo users + assignments
    for (const u of users) {
        const passwordHash = await bcryptjs_1.default.hash(u.password, 10);
        const user = await prisma_1.prisma.user.upsert({
            where: { email: u.email },
            create: {
                email: u.email,
                displayName: u.displayName,
                role: u.role,
                passwordHash,
                srNumber: u.srNumber,
            },
            update: { displayName: u.displayName, role: u.role, passwordHash, srNumber: u.srNumber },
        });
        // Keep assignments in sync (simple approach for seed data).
        await prisma_1.prisma.userAssignment.deleteMany({ where: { userId: user.id } });
        for (const a of u.assignments) {
            await prisma_1.prisma.userAssignment.create({
                data: {
                    userId: user.id,
                    programmeId: a.programmeId,
                    subProgrammeId: 'subProgrammeId' in a ? a.subProgrammeId : null,
                    unitId: 'unitId' in a ? a.unitId : null,
                },
            });
        }
    }
}
