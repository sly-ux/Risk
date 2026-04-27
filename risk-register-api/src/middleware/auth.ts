import type { NextFunction, Request, Response } from 'express'
import { prisma } from '../services/prisma'
import { verifyUserToken } from '../auth/jwt'
import type { UserRole } from '@prisma/client'

export type AuthedRequest = Request & {
  auth?: {
    userId: string
    role: UserRole
  }
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.header('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : ''
  if (!token) return res.status(401).json({ error: 'missing token' })

  let payload: { sub: string }
  try {
    payload = verifyUserToken(token)
  } catch {
    return res.status(401).json({ error: 'invalid token' })
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, role: true } })
  if (!user) return res.status(401).json({ error: 'unknown user' })

  req.auth = { userId: user.id, role: user.role }
  next()
}

export function requireRole(roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const role = req.auth?.role
    if (!role) return res.status(401).json({ error: 'unauthenticated' })
    if (!roles.includes(role)) return res.status(403).json({ error: 'forbidden' })
    next()
  }
}

