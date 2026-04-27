const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:4000'

const LS_TOKEN = 'risk-register:token'

export function getToken() {
  try {
    return localStorage.getItem(LS_TOKEN)
  } catch {
    return null
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(LS_TOKEN, token)
    else localStorage.removeItem(LS_TOKEN)
  } catch {
    // ignore
  }
}

export async function apiFetch(path: string, init?: RequestInit) {
  const token = getToken()
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`API ${res.status}: ${text || res.statusText}`)
  }
  return res
}

