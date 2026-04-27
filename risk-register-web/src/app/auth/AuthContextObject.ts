import { createContext } from 'react'
import type { Assignment, User } from '../types'

export type AuthState = {
  user: User | null
  assignments: Assignment[]
  accessibleUnitIds: string[]
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthState | null>(null)

