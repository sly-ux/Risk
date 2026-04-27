import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Divider,
  Paper,
  TextField,
  Typography,
} from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import type { Role } from '../types'
import { adminDeleteUser, adminListUsers } from '../storage/adminStorage'
import { fetchOrgTree, type OrgTreeProgramme } from '../storage/orgStorage'

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrator',
  ULTIMATE_RISK_CHAMPION: 'Ultimate Risk Owner',
  RISK_CHAMPION: 'Risk Champion',
  ACCOUNTABLE_RISK_OWNER: 'Accountable Risk Owner',
  RESPONSIBLE_RISK_OWNER: 'Responsible Risk Owner',
  AUDITOR: 'Auditor',
}

export function AdminUserTrackingPage() {
  const { user } = useAuth()
  if (user?.role !== 'ADMIN') return <Alert severity="error">You do not have access to Administration.</Alert>

  const [org, setOrg] = useState<OrgTreeProgramme[] | null>(null)
  const [data, setData] = useState<Awaited<ReturnType<typeof adminListUsers>> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')

  const reload = () => {
    setError(null)
    setBusy(true)
    Promise.all([fetchOrgTree(), adminListUsers()])
      .then(([tree, d]) => {
        setOrg(tree)
        setData(d)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Failed to load'))
      .finally(() => setBusy(false))
  }

  useEffect(() => {
    reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const programmes = org ?? []

  const filteredUsers = useMemo(() => {
    if (!data) return []
    const q = search.trim().toLowerCase()
    if (!q) return data.users
    return data.users.filter((u) => {
      const sr = (u.srNumber ?? '').toLowerCase()
      return (
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        (sr && sr.includes(q))
      )
    })
  }, [data, search])

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 900 }}>
            Accounts
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Review users, roles, and assigned scopes.
          </Typography>
        </Box>
        <Button variant="outlined" onClick={reload} disabled={busy}>
          Refresh
        </Button>
      </Box>

      {error ? <Alert severity="error">{error}</Alert> : null}

      <Divider />

      {!data ? (
        <Typography variant="body2" color="text.secondary">
          Loading…
        </Typography>
      ) : data.users.length === 0 ? (
        <Alert severity="info">No users yet.</Alert>
      ) : (
        <>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <TextField
              label="Search"
              placeholder="Email, display name, or SR number"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              size="small"
              fullWidth
            />
          </Paper>
          <Typography variant="body2" color="text.secondary">
            Showing {filteredUsers.length} of {data.users.length}
          </Typography>
          {filteredUsers.length === 0 ? (
            <Alert severity="info">No accounts match your search.</Alert>
          ) : null}
        </>
      )}

      {!data || data.users.length === 0 ? null : filteredUsers.length === 0 ? null : (
        filteredUsers.map((u) => {
          const a = data.assignments.filter((x) => x.userId === u.id)
          return (
            <Card key={u.id} variant="outlined">
              <CardContent sx={{ display: 'grid', gap: 0.75 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 900 }}>
                    {u.displayName}
                  </Typography>
                  <Chip size="small" label={ROLE_LABELS[u.role]} />
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {u.email}
                </Typography>
                {u.role !== 'ADMIN' && u.srNumber ? (
                  <Typography variant="body2" color="text.secondary">
                    SR number: {u.srNumber}
                  </Typography>
                ) : null}
                <Typography variant="body2" color="text.secondary">
                  Assignments:{' '}
                  {u.role === 'AUDITOR' || u.role === 'ADMIN'
                    ? 'All programmes'
                    : a.length === 0
                      ? 'None'
                      : a
                          .map((x) => {
                            const p = programmes.find((p0) => p0.id === x.programmeId)?.name ?? x.programmeId
                            const s =
                              x.subProgrammeId
                                ? programmes
                                    .find((p0) => p0.id === x.programmeId)
                                    ?.subProgrammes.find((s0) => s0.id === x.subProgrammeId)?.name ?? x.subProgrammeId
                                : null
                            const un =
                              x.unitId && x.subProgrammeId
                                ? programmes
                                    .find((p0) => p0.id === x.programmeId)
                                    ?.subProgrammes.find((s0) => s0.id === x.subProgrammeId)
                                    ?.units.find((u0) => u0.id === x.unitId)?.name ?? x.unitId
                                : null
                            return [p, s, un].filter(Boolean).join(' / ')
                          })
                          .join(', ')}
                </Typography>
              </CardContent>
              <CardActions sx={{ px: 2, pb: 2 }}>
                <Button
                  color="error"
                  variant="outlined"
                  disabled={busy || u.id === user.id}
                  onClick={() => {
                    setError(null)
                    setBusy(true)
                    void adminDeleteUser(u.id)
                      .then(() => reload())
                      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Failed to delete'))
                      .finally(() => setBusy(false))
                  }}
                >
                  Delete
                </Button>
                {u.id === user.id ? (
                  <Typography variant="caption" color="text.secondary">
                    (You can’t delete yourself)
                  </Typography>
                ) : null}
              </CardActions>
            </Card>
          )
        })
      )}
    </Box>
  )
}

