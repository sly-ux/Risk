"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createServer = createServer;
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const prisma_1 = require("./services/prisma");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jwt_1 = require("./auth/jwt");
const auth_1 = require("./middleware/auth");
const access_1 = require("./services/access");
const registerStatusSchema = zod_1.z.enum(['draft', 'finalized']);
const SR_NUMBER_PATTERN = /^SR\d{3,}$/i;
function normalizeSrNumber(value) {
    const v = (value ?? '').trim().toUpperCase();
    return v.length ? v : null;
}
const storedRegisterSchema = zod_1.z.object({
    id: zod_1.z.string().min(1),
    unitId: zod_1.z.string().min(1),
    status: registerStatusSchema,
    title: zod_1.z.string().min(1),
    rows: zod_1.z.array(zod_1.z.record(zod_1.z.string(), zod_1.z.string())),
});
function createServer() {
    const app = (0, express_1.default)();
    app.use((0, cors_1.default)());
    app.use(express_1.default.json({ limit: '2mb' }));
    app.get('/health', (_req, res) => {
        res.json({ ok: true });
    });
    // Proves MySQL connectivity end-to-end.
    app.get('/health/db', async (_req, res) => {
        try {
            await prisma_1.prisma.$queryRaw `SELECT 1`;
            res.json({ ok: true, db: 'up' });
        }
        catch {
            res.status(500).json({ ok: false, db: 'down' });
        }
    });
    const loginSchema = zod_1.z.object({
        email: zod_1.z.string().email(),
        password: zod_1.z.string().min(1),
    });
    app.post('/auth/login', async (req, res) => {
        const parsed = loginSchema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: parsed.error.flatten() });
        const user = await prisma_1.prisma.user.findUnique({ where: { email: parsed.data.email } });
        if (!user)
            return res.status(401).json({ error: 'invalid credentials' });
        const ok = await bcryptjs_1.default.compare(parsed.data.password, user.passwordHash);
        if (!ok)
            return res.status(401).json({ error: 'invalid credentials' });
        const token = (0, jwt_1.signUserToken)(user.id);
        res.json({
            token,
            user: {
                id: user.id,
                email: user.email,
                displayName: user.displayName,
                role: user.role,
                srNumber: user.srNumber,
            },
        });
    });
    app.get('/me', auth_1.requireAuth, async (req, res) => {
        const user = await prisma_1.prisma.user.findUnique({
            where: { id: req.auth.userId },
            select: { id: true, email: true, displayName: true, role: true, srNumber: true },
        });
        if (!user)
            return res.status(404).json({ error: 'not found' });
        const assignments = await prisma_1.prisma.userAssignment.findMany({
            where: { userId: user.id },
            select: { id: true, programmeId: true, subProgrammeId: true, unitId: true },
        });
        const accessibleUnitIds = await (0, access_1.listAccessibleUnitIds)(user.id, user.role);
        res.json({ user, assignments, accessibleUnitIds });
    });
    app.get('/org/tree', auth_1.requireAuth, async (_req, res) => {
        const programmes = await prisma_1.prisma.programme.findMany({
            orderBy: { name: 'asc' },
            include: { subProgrammes: { orderBy: { name: 'asc' }, include: { units: { orderBy: { name: 'asc' } } } } },
        });
        res.json(programmes);
    });
    // Resolve the owner display names for a specific unit, based on assignments.
    // - RESPONSIBLE_RISK_OWNER is unit-scoped (unitId must match)
    // - ACCOUNTABLE_RISK_OWNER is programme-scoped (programmeId matches; unitId/subProgrammeId null)
    // - ULTIMATE_RISK_CHAMPION is programme-scoped (programmeId matches; unitId/subProgrammeId null)
    app.get('/org/unit-owners', auth_1.requireAuth, async (req, res) => {
        const unitId = typeof req.query.unitId === 'string' ? req.query.unitId : '';
        if (!unitId)
            return res.status(400).json({ error: 'unitId is required' });
        const unit = await prisma_1.prisma.unit.findUnique({
            where: { id: unitId },
            include: { subProgramme: { include: { programme: true } } },
        });
        if (!unit)
            return res.status(404).json({ error: 'unit not found' });
        const programmeId = unit.subProgramme.programmeId;
        const [responsibleUsers, accountableUsers, ultimateUsers] = await Promise.all([
            prisma_1.prisma.user.findMany({
                where: {
                    role: 'RESPONSIBLE_RISK_OWNER',
                    assignments: { some: { unitId } },
                },
                select: { id: true, displayName: true, srNumber: true },
                orderBy: { displayName: 'asc' },
            }),
            prisma_1.prisma.user.findMany({
                where: {
                    role: 'ACCOUNTABLE_RISK_OWNER',
                    assignments: { some: { programmeId, unitId: null, subProgrammeId: null } },
                },
                select: { id: true, displayName: true, srNumber: true },
                orderBy: { displayName: 'asc' },
            }),
            prisma_1.prisma.user.findMany({
                where: {
                    role: 'ULTIMATE_RISK_CHAMPION',
                    assignments: { some: { programmeId, unitId: null, subProgrammeId: null } },
                },
                select: { id: true, displayName: true, srNumber: true },
                orderBy: { displayName: 'asc' },
            }),
        ]);
        res.json({
            unit: { id: unit.id, name: unit.name },
            programme: { id: unit.subProgramme.programme.id, name: unit.subProgramme.programme.name },
            subProgramme: { id: unit.subProgramme.id, name: unit.subProgramme.name },
            owners: {
                responsible: responsibleUsers.map((u) => ({ id: u.id, displayName: u.displayName, srNumber: u.srNumber })),
                accountable: accountableUsers.map((u) => ({ id: u.id, displayName: u.displayName, srNumber: u.srNumber })),
                ultimate: ultimateUsers.map((u) => ({ id: u.id, displayName: u.displayName, srNumber: u.srNumber })),
            },
        });
    });
    // Admin: manage users and assignments.
    const assignmentInputSchema = zod_1.z.object({
        programmeId: zod_1.z.string().min(1),
        subProgrammeId: zod_1.z.string().min(1).optional(),
        unitId: zod_1.z.string().min(1).optional(),
    });
    const createUserSchema = zod_1.z
        .object({
        email: zod_1.z.string().email(),
        displayName: zod_1.z.string().min(1),
        password: zod_1.z.string().min(6),
        role: zod_1.z.enum([
            'ADMIN',
            'ULTIMATE_RISK_CHAMPION',
            'RISK_CHAMPION',
            'ACCOUNTABLE_RISK_OWNER',
            'RESPONSIBLE_RISK_OWNER',
            'AUDITOR',
        ]),
        assignments: zod_1.z.array(assignmentInputSchema).default([]),
        srNumber: zod_1.z.string().max(64).optional(),
    })
        .superRefine((data, ctx) => {
        if (data.role === 'ADMIN')
            return;
        const sn = (data.srNumber ?? '').trim();
        if (!sn) {
            ctx.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                message: 'SR number is required for non-administrator accounts',
                path: ['srNumber'],
            });
            return;
        }
        if (!SR_NUMBER_PATTERN.test(sn)) {
            ctx.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                message: 'SR number must follow format SRxxxxx (SR + numbers)',
                path: ['srNumber'],
            });
        }
    });
    app.get('/admin/users', auth_1.requireAuth, (0, auth_1.requireRole)(['ADMIN']), async (_req, res) => {
        const users = await prisma_1.prisma.user.findMany({
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                email: true,
                displayName: true,
                srNumber: true,
                role: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        const assignments = await prisma_1.prisma.userAssignment.findMany({
            select: { id: true, userId: true, programmeId: true, subProgrammeId: true, unitId: true },
        });
        res.json({ users, assignments });
    });
    app.post('/admin/users', auth_1.requireAuth, (0, auth_1.requireRole)(['ADMIN']), async (req, res) => {
        const parsed = createUserSchema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: parsed.error.flatten() });
        const passwordHash = await bcryptjs_1.default.hash(parsed.data.password, 10);
        const srNumber = parsed.data.role === 'ADMIN' ? null : normalizeSrNumber(parsed.data.srNumber);
        let created;
        try {
            created = await prisma_1.prisma.user.create({
                data: {
                    email: parsed.data.email,
                    displayName: parsed.data.displayName,
                    role: parsed.data.role,
                    passwordHash,
                    srNumber,
                },
                select: {
                    id: true,
                    email: true,
                    displayName: true,
                    srNumber: true,
                    role: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
                return res.status(409).json({ error: 'That email or SR number is already in use.' });
            }
            throw e;
        }
        for (const a of parsed.data.assignments) {
            await prisma_1.prisma.userAssignment.create({
                data: {
                    userId: created.id,
                    programmeId: a.programmeId,
                    subProgrammeId: a.subProgrammeId ?? null,
                    unitId: a.unitId ?? null,
                },
            });
        }
        res.status(201).json({ user: created });
    });
    const updateUserSchema = zod_1.z.object({
        displayName: zod_1.z.string().min(1).optional(),
        srNumber: zod_1.z.string().max(64).optional(),
        role: zod_1.z
            .enum([
            'ADMIN',
            'ULTIMATE_RISK_CHAMPION',
            'RISK_CHAMPION',
            'ACCOUNTABLE_RISK_OWNER',
            'RESPONSIBLE_RISK_OWNER',
            'AUDITOR',
        ])
            .optional(),
        password: zod_1.z.string().min(6).optional(),
        assignments: zod_1.z.array(assignmentInputSchema).optional(),
    });
    app.put('/admin/users/:id', auth_1.requireAuth, (0, auth_1.requireRole)(['ADMIN']), async (req, res) => {
        const id = String(req.params.id);
        const parsed = updateUserSchema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: parsed.error.flatten() });
        const data = {};
        if (parsed.data.displayName)
            data.displayName = parsed.data.displayName;
        if (parsed.data.role)
            data.role = parsed.data.role;
        if (parsed.data.password)
            data.passwordHash = await bcryptjs_1.default.hash(parsed.data.password, 10);
        if (parsed.data.role === 'ADMIN')
            data.srNumber = null;
        else if (parsed.data.srNumber !== undefined) {
            const v = normalizeSrNumber(parsed.data.srNumber);
            if (v !== null && !SR_NUMBER_PATTERN.test(v)) {
                return res.status(400).json({ error: 'SR number must follow format SRxxxxx (SR + numbers)' });
            }
            data.srNumber = v;
        }
        let updated;
        try {
            updated = await prisma_1.prisma.user.update({
                where: { id },
                data,
                select: {
                    id: true,
                    email: true,
                    displayName: true,
                    srNumber: true,
                    role: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
                return res.status(409).json({ error: 'That SR number is already in use.' });
            }
            throw e;
        }
        if (parsed.data.assignments) {
            await prisma_1.prisma.userAssignment.deleteMany({ where: { userId: id } });
            for (const a of parsed.data.assignments) {
                await prisma_1.prisma.userAssignment.create({
                    data: {
                        userId: id,
                        programmeId: a.programmeId,
                        subProgrammeId: a.subProgrammeId ?? null,
                        unitId: a.unitId ?? null,
                    },
                });
            }
        }
        res.json({ user: updated });
    });
    app.delete('/admin/users/:id', auth_1.requireAuth, (0, auth_1.requireRole)(['ADMIN']), async (req, res) => {
        const id = String(req.params.id);
        await prisma_1.prisma.userAssignment.deleteMany({ where: { userId: id } });
        await prisma_1.prisma.user.delete({ where: { id } });
        res.status(204).end();
    });
    app.get('/admin/activity-logs', auth_1.requireAuth, (0, auth_1.requireRole)(['ADMIN']), async (_req, res) => {
        const logs = await prisma_1.prisma.activityLog.findMany({
            orderBy: { createdAt: 'desc' },
            take: 2000,
        });
        const unitIds = [...new Set(logs.map((l) => l.unitId))];
        const units = unitIds.length > 0
            ? await prisma_1.prisma.unit.findMany({
                where: { id: { in: unitIds } },
                include: {
                    subProgramme: {
                        include: { programme: true },
                    },
                },
            })
            : [];
        const unitById = new Map(units.map((u) => [u.id, u]));
        res.json({
            logs: logs.map((l) => {
                const u = unitById.get(l.unitId);
                return {
                    id: l.id,
                    createdAt: l.createdAt.toISOString(),
                    actorUserId: l.actorUserId,
                    actorEmail: l.actorEmail,
                    actorName: l.actorName,
                    actorSrNumber: l.actorSrNumber,
                    actorRole: l.actorRole,
                    action: l.action,
                    registerId: l.registerId,
                    unitId: l.unitId,
                    programmeId: u?.subProgramme.programme.id ?? null,
                    programmeName: u?.subProgramme.programme.name ?? null,
                    subProgrammeId: u?.subProgramme.id ?? null,
                    subProgrammeName: u?.subProgramme.name ?? null,
                    unitName: u?.name ?? null,
                    details: l.details,
                };
            }),
        });
    });
    app.get('/registers', async (req, res) => {
        // Backwards-compatible: allow unauthenticated demo usage.
        // If token is present, enforce access rules.
        const unitId = typeof req.query.unitId === 'string' ? req.query.unitId : '';
        const status = typeof req.query.status === 'string' ? req.query.status : undefined;
        if (!unitId)
            return res.status(400).json({ error: 'unitId is required' });
        const parsedStatus = status ? registerStatusSchema.safeParse(status) : null;
        if (status && !parsedStatus?.success)
            return res.status(400).json({ error: 'invalid status' });
        const header = req.header('authorization') || '';
        if (header.startsWith('Bearer ')) {
            // Minimal inline auth check (so existing demo calls without auth still work).
            const token = header.slice('Bearer '.length);
            try {
                const authedReq = req;
                // Reuse middleware logic.
                const { verifyUserToken } = await Promise.resolve().then(() => __importStar(require('./auth/jwt')));
                const payload = verifyUserToken(token);
                const user = await prisma_1.prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, role: true } });
                if (!user)
                    return res.status(401).json({ error: 'unknown user' });
                const unitIds = await (0, access_1.listAccessibleUnitIds)(user.id, user.role);
                if (!unitIds.includes(unitId))
                    return res.status(403).json({ error: 'forbidden' });
                authedReq.auth = { userId: user.id, role: user.role };
            }
            catch {
                return res.status(401).json({ error: 'invalid token' });
            }
        }
        const registers = await prisma_1.prisma.register.findMany({
            where: { unitId, ...(parsedStatus?.success ? { status: parsedStatus.data } : {}) },
            orderBy: { updatedAt: 'desc' },
        });
        res.json(registers.map((r) => ({
            id: r.id,
            unitId: r.unitId,
            status: r.status,
            title: r.title,
            updatedAt: r.updatedAt.toISOString(),
            rows: r.rows,
        })));
    });
    app.get('/registers/:id', async (req, res) => {
        const id = req.params.id;
        const reg = await prisma_1.prisma.register.findUnique({ where: { id } });
        if (!reg)
            return res.status(404).json({ error: 'not found' });
        res.json({
            id: reg.id,
            unitId: reg.unitId,
            status: reg.status,
            title: reg.title,
            updatedAt: reg.updatedAt.toISOString(),
            rows: reg.rows,
        });
    });
    app.put('/registers/:id', async (req, res) => {
        const id = req.params.id;
        const parsed = storedRegisterSchema.safeParse({ ...req.body, id });
        if (!parsed.success)
            return res.status(400).json({ error: parsed.error.flatten() });
        let registerLogActor = null;
        let priorRegisterForLog = null;
        // If authenticated, enforce role + scope permissions.
        const header = req.header('authorization') || '';
        if (header.startsWith('Bearer ')) {
            const token = header.slice('Bearer '.length);
            try {
                const { verifyUserToken } = await Promise.resolve().then(() => __importStar(require('./auth/jwt')));
                const payload = verifyUserToken(token);
                const user = await prisma_1.prisma.user.findUnique({
                    where: { id: payload.sub },
                    select: { id: true, email: true, displayName: true, role: true, srNumber: true },
                });
                if (!user)
                    return res.status(401).json({ error: 'unknown user' });
                registerLogActor = user;
                priorRegisterForLog = await prisma_1.prisma.register.findUnique({
                    where: { id },
                    select: { status: true },
                });
                const unitIds = await (0, access_1.listAccessibleUnitIds)(user.id, user.role);
                if (!unitIds.includes(parsed.data.unitId))
                    return res.status(403).json({ error: 'forbidden' });
                const isDraft = parsed.data.status === 'draft';
                const isFinalized = parsed.data.status === 'finalized';
                const canEditDraft = user.role === 'ADMIN' || user.role === 'ACCOUNTABLE_RISK_OWNER';
                const canFinalize = user.role === 'ADMIN' || user.role === 'ACCOUNTABLE_RISK_OWNER';
                const canAddActionsOnFinalized = user.role === 'RESPONSIBLE_RISK_OWNER';
                if (isDraft && !canEditDraft)
                    return res.status(403).json({ error: 'read-only role' });
                if (isFinalized && !canFinalize && !canAddActionsOnFinalized)
                    return res.status(403).json({ error: 'cannot edit finalized' });
                // Responsible owners may only fill action execution fields on finalized registers,
                // and only once (empty -> non-empty). No other edits allowed.
                if (isFinalized && canAddActionsOnFinalized) {
                    const existing = await prisma_1.prisma.register.findUnique({ where: { id } });
                    if (!existing)
                        return res.status(404).json({ error: 'not found' });
                    const beforeRows = existing.rows ?? [];
                    const afterRows = parsed.data.rows ?? [];
                    if (beforeRows.length !== afterRows.length)
                        return res.status(400).json({ error: 'row count mismatch' });
                    const ACTION_COLS = ['Actions Required', 'Actions Taken', 'Action Date', 'Actions'];
                    for (let i = 0; i < beforeRows.length; i++) {
                        const b = beforeRows[i] ?? {};
                        const a = afterRows[i] ?? {};
                        // Ensure only action columns are changed.
                        const keys = new Set([...Object.keys(b), ...Object.keys(a)]);
                        for (const k of keys) {
                            const bv = (b[k] ?? '');
                            const av = (a[k] ?? '');
                            if (bv === av)
                                continue;
                            if (!ACTION_COLS.includes(k))
                                return res.status(400).json({ error: 'only Actions fields can be edited' });
                        }
                        // Ensure action fields are only filled once (empty -> non-empty).
                        for (const k of ACTION_COLS) {
                            const bv = (b[k] ?? '');
                            const av = (a[k] ?? '');
                            if (bv && av !== bv)
                                return res.status(400).json({ error: `field locked: ${k}` });
                            if (!bv && av === '')
                                continue;
                            if (!bv && av !== '' && typeof av !== 'string')
                                return res.status(400).json({ error: `invalid ${k}` });
                        }
                    }
                }
            }
            catch {
                return res.status(401).json({ error: 'invalid token' });
            }
        }
        // Ensure unit exists (helps catch typos early).
        const unit = await prisma_1.prisma.unit.findUnique({ where: { id: parsed.data.unitId } });
        if (!unit)
            return res.status(400).json({ error: 'unknown unitId' });
        const saved = await prisma_1.prisma.register.upsert({
            where: { id },
            create: {
                id,
                unitId: parsed.data.unitId,
                status: parsed.data.status,
                title: parsed.data.title,
                rows: parsed.data.rows,
            },
            update: {
                unitId: parsed.data.unitId,
                status: parsed.data.status,
                title: parsed.data.title,
                rows: parsed.data.rows,
            },
        });
        if (registerLogActor) {
            const finalizedNow = priorRegisterForLog?.status === 'draft' && saved.status === 'finalized';
            const rowCount = Array.isArray(parsed.data.rows) ? parsed.data.rows.length : 0;
            void prisma_1.prisma.activityLog
                .create({
                data: {
                    actorUserId: registerLogActor.id,
                    actorEmail: registerLogActor.email,
                    actorName: registerLogActor.displayName,
                    actorSrNumber: registerLogActor.srNumber,
                    actorRole: registerLogActor.role,
                    action: finalizedNow ? 'REGISTER_FINALIZED' : 'REGISTER_SAVED',
                    registerId: saved.id,
                    unitId: saved.unitId,
                    details: {
                        title: saved.title,
                        status: saved.status,
                        previousStatus: priorRegisterForLog?.status ?? null,
                        rowCount,
                        created: !priorRegisterForLog,
                    },
                },
            })
                .catch(() => {
                // Non-fatal: register save must succeed even if audit insert fails.
            });
        }
        res.json({
            id: saved.id,
            unitId: saved.unitId,
            status: saved.status,
            title: saved.title,
            updatedAt: saved.updatedAt.toISOString(),
            rows: saved.rows,
        });
    });
    return app;
}
