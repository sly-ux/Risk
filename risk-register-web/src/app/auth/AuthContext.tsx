import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthContext } from './AuthContextObject'
import type { Assignment, User } from '../types'
import { apiFetch, setToken, getToken } from '../storage/apiClient'

type MeResponse = {
  user: User
  assignments: Assignment[]
  accessibleUnitIds?: string[]
  accessible_unit_ids?: string[]
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [accessibleUnitIds, setAccessibleUnitIds] = useState<string[]>([])

  const getAccessibleUnitIds = (me: MeResponse) => me.accessibleUnitIds ?? me.accessible_unit_ids ?? []

  useEffect(() => {
    let cancelled = false
    const token = getToken()
    if (!token) return
    void apiFetch('/auth/me')
      .then((r) => r.json() as Promise<MeResponse>)
      .then((me) => {
        if (cancelled) return
        setUser(me.user)
        setAssignments(me.assignments)
        setAccessibleUnitIds(getAccessibleUnitIds(me))
      })
      .catch(() => {
        if (cancelled) return
        setToken(null)
        setUser(null)
        setAssignments([])
        setAccessibleUnitIds([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    const json = (await res.json()) as { token: string }
    setToken(json.token)

    const meRes = await apiFetch('/auth/me')
    const me = (await meRes.json()) as MeResponse
    setUser(me.user)
    setAssignments(me.assignments)
    setAccessibleUnitIds(getAccessibleUnitIds(me))
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    setAssignments([])
    setAccessibleUnitIds([])
  }, [])

  const value = useMemo(
    () => ({ user, assignments, accessibleUnitIds, login, logout }),
    [user, assignments, accessibleUnitIds, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

