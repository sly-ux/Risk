"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = requireAuth;
exports.requireRole = requireRole;
const prisma_1 = require("../services/prisma");
const jwt_1 = require("../auth/jwt");
async function requireAuth(req, res, next) {
    const header = req.header('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
    if (!token)
        return res.status(401).json({ error: 'missing token' });
    let payload;
    try {
        payload = (0, jwt_1.verifyUserToken)(token);
    }
    catch {
        return res.status(401).json({ error: 'invalid token' });
    }
    const user = await prisma_1.prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, role: true } });
    if (!user)
        return res.status(401).json({ error: 'unknown user' });
    req.auth = { userId: user.id, role: user.role };
    next();
}
function requireRole(roles) {
    return (req, res, next) => {
        const role = req.auth?.role;
        if (!role)
            return res.status(401).json({ error: 'unauthenticated' });
        if (!roles.includes(role))
            return res.status(403).json({ error: 'forbidden' });
        next();
    };
}
