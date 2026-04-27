import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import type { Role } from '../types'
import { adminListActivityLogs, type ActivityLogEntry } from '../storage/adminStorage'
import { fetchOrgTree, type OrgTreeProgramme } from '../storage/orgStorage'

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrator',
  ULTIMATE_RISK_CHAMPION: 'Ultimate Risk Owner',
  RISK_CHAMPION: 'Risk Champion',
  ACCOUNTABLE_RISK_OWNER: 'Accountable Risk Owner',
  RESPONSIBLE_RISK_OWNER: 'Responsible Risk Owner',
  AUDITOR: 'Auditor',
}

function actionLabel(action: string) {
  if (action === 'REGISTER_FINALIZED') return 'Register finalized'
  if (action === 'REGISTER_SAVED') return 'Register saved'
  return action
}

function registerTitleFromDetails(entry: ActivityLogEntry): string {
  const d = entry.details as Record<string, unknown> | null
  if (!d || typeof d !== 'object') return ''
  return typeof d.title === 'string' ? d.title : ''
}

function detailsSummary(entry: ActivityLogEntry): string {
  const d = entry.details as Record<string, unknown> | null
  if (!d || typeof d !== 'object') return '—'
  const parts: string[] = []
  if (typeof d.title === 'string') parts.push(`Title: ${d.title}`)
  if (typeof d.status === 'string') parts.push(`Status: ${d.status}`)
  if (typeof d.previousStatus === 'string' || d.previousStatus === null) {
    if (d.previousStatus !== null) parts.push(`Was: ${d.previousStatus}`)
  }
  if (typeof d.rowCount === 'number') parts.push(`Rows: ${d.rowCount}`)
  if (d.created === true) parts.push('New register')
  return parts.length ? parts.join(' · ') : '—'
}

function localDateKey(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function AdminActivityLogPage() {
  const { user } = useAuth()
  if (user?.role !== 'ADMIN') return <Alert severity="error">You do not have access to Administration.</Alert>

  const [logs, setLogs] = useState<ActivityLogEntry[] | null>(null)
  const [org, setOrg] = useState<OrgTreeProgramme[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [userQuery, setUserQuery] = useState('')
  const [registerQuery, setRegisterQuery] = useState('')
  const [activityDate, setActivityDate] = useState('') // yyyy-mm-dd
  const [programmeId, setProgrammeId] = useState('')
  const [subProgrammeId, setSubProgrammeId] = useState('')

  const reload = useCallback(() => {
    setError(null)
    setBusy(true)
    Promise.all([adminListActivityLogs(), fetchOrgTree()])
      .then(([r, tree]) => {
        setLogs(r.logs)
        setOrg(tree)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Failed to load'))
      .finally(() => setBusy(false))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const programmes = org ?? []
  const subProgrammes = useMemo(
    () => programmes.find((p) => p.id === programmeId)?.subProgrammes ?? [],
    [programmes, programmeId],
  )

  useEffect(() => {
    if (!programmeId) return
    if (subProgrammes.some((s) => s.id === subProgrammeId)) return
    setSubProgrammeId('')
  }, [programmeId, subProgrammes, subProgrammeId])

  const filteredLogs = useMemo(() => {
    if (!logs) return []
    const uq = userQuery.trim().toLowerCase()
    const rq = registerQuery.trim().toLowerCase()
    return logs.filter((row) => {
      if (uq) {
        const hay = [row.actorName, row.actorEmail, row.actorSrNumber ?? '']
          .join(' ')
          .toLowerCase()
        if (!hay.includes(uq)) return false
      }
      if (rq) {
        const title = registerTitleFromDetails(row).toLowerCase()
        if (!title.includes(rq) && !row.registerId.toLowerCase().includes(rq)) return false
      }
      if (activityDate && localDateKey(row.createdAt) !== activityDate) return false
      if (programmeId && row.programmeId !== programmeId) return false
      if (subProgrammeId && row.subProgrammeId !== subProgrammeId) return false
      return true
    })
  }, [logs, userQuery, registerQuery, activityDate, programmeId, subProgrammeId])

  const clearFilters = () => {
    setUserQuery('')
    setRegisterQuery('')
    setActivityDate('')
    setProgrammeId('')
    setSubProgrammeId('')
  }

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 900 }}>
            Activity log
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Saved registers and finalizations (authenticated users only). Use the filters to narrow results.
          </Typography>
        </Box>
        <Button variant="outlined" onClick={reload} disabled={busy}>
          Refresh
        </Button>
      </Box>

      {error ? <Alert severity="error">{error}</Alert> : null}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5 }}>
          Search and filters
        </Typography>
        <Stack spacing={1.5}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} useFlexGap flexWrap="wrap">
            <TextField
              label="User (name, email, or SR)"
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              size="small"
              sx={{ minWidth: { md: 220 }, flex: { md: '1 1 200px' } }}
            />
            <TextField
              label="Register name or ID"
              value={registerQuery}
              onChange={(e) => setRegisterQuery(e.target.value)}
              size="small"
              sx={{ minWidth: { md: 220 }, flex: { md: '1 1 200px' } }}
            />
            <TextField
              label="Activity date"
              type="date"
              value={activityDate}
              onChange={(e) => setActivityDate(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
              sx={{ minWidth: { md: 160 } }}
            />
          </Stack>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} useFlexGap flexWrap="wrap">
            <FormControl size="small" sx={{ minWidth: { md: 220 }, flex: { md: '1 1 200px' } }}>
              <InputLabel id="log-prog-label">Programme</InputLabel>
              <Select
                labelId="log-prog-label"
                label="Programme"
                value={programmeId}
                onChange={(e) => setProgrammeId(e.target.value as string)}
              >
                <MenuItem value="">
                  <em>All programmes</em>
                </MenuItem>
                {programmes.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: { md: 220 }, flex: { md: '1 1 200px' } }} disabled={!programmeId}>
              <InputLabel id="log-sub-label">Sub programme</InputLabel>
              <Select
                labelId="log-sub-label"
                label="Sub programme"
                value={subProgrammeId}
                onChange={(e) => setSubProgrammeId(e.target.value as string)}
              >
                <MenuItem value="">
                  <em>All in programme</em>
                </MenuItem>
                {subProgrammes.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button variant="text" onClick={clearFilters} disabled={busy}>
              Clear filters
            </Button>
          </Stack>
        </Stack>
      </Paper>

      <Divider />

      {!logs ? (
        <Typography variant="body2" color="text.secondary">
          Loading…
        </Typography>
      ) : logs.length === 0 ? (
        <Alert severity="info">No activity recorded yet.</Alert>
      ) : (
        <>
          <Typography variant="body2" color="text.secondary">
            Showing {filteredLogs.length} of {logs.length} entries
          </Typography>
          {filteredLogs.length === 0 ? (
            <Alert severity="info">No entries match the current filters.</Alert>
          ) : (
            <Paper variant="outlined" sx={{ overflow: 'auto' }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 800 }}>When</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>User</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Action</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Register / location</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Details</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredLogs.map((row) => {
                    const regTitle = registerTitleFromDetails(row)
                    return (
                      <TableRow key={row.id}>
                        <TableCell sx={{ whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                          {new Date(row.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell sx={{ verticalAlign: 'top', minWidth: 200 }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {row.actorName}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            {row.actorEmail}
                          </Typography>
                          {row.actorSrNumber ? (
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                              SR {row.actorSrNumber}
                            </Typography>
                          ) : null}
                          <Chip size="small" label={ROLE_LABELS[row.actorRole] ?? row.actorRole} sx={{ mt: 0.5 }} />
                        </TableCell>
                        <TableCell sx={{ verticalAlign: 'top' }}>{actionLabel(row.action)}</TableCell>
                        <TableCell sx={{ verticalAlign: 'top', maxWidth: 320 }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {regTitle || '(no title)'}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            {[row.programmeName, row.subProgrammeName, row.unitName].filter(Boolean).join(' → ') ||
                              `Unit ${row.unitId}`}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontFamily: 'monospace' }}>
                            {row.registerId}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ verticalAlign: 'top', maxWidth: 420 }}>{detailsSummary(row)}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </Paper>
          )}
        </>
      )}
    </Box>
  )
}
