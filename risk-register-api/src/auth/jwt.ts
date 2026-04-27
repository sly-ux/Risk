import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'dev-insecure-secret'

export type JwtPayload = {
  sub: string
}

export function signUserToken(userId: string) {
  const payload: JwtPayload = { sub: userId }
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '12h' })
}

export function verifyUserToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload
}

