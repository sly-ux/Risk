import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import type { Role } from '../types'
import { adminCreateUser } from '../storage/adminStorage'
import { fetchOrgTree, type OrgTreeProgramme } from '../storage/orgStorage'

const ROLE_OPTIONS: { id: Role; label: string }[] = [
  { id: 'ADMIN', label: 'Administrator' },
  { id: 'ULTIMATE_RISK_CHAMPION', label: 'Ultimate Risk Owner' },
  { id: 'RISK_CHAMPION', label: 'Risk Champion' },
  { id: 'ACCOUNTABLE_RISK_OWNER', label: 'Accountable Risk Owner' },
  { id: 'RESPONSIBLE_RISK_OWNER', label: 'Responsible Risk Owner' },
  { id: 'AUDITOR', label: 'Auditor' },
]

export function AdminCreateUserPage() {
  const { user } = useAuth()
  if (user?.role !== 'ADMIN') return <Alert severity="error">You do not have access to Administration.</Alert>

  const [org, setOrg] = useState<OrgTreeProgramme[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    setError(null)
    void fetchOrgTree()
      .then((tree) => {
        if (!cancelled) setOrg(tree)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [srNumber, setSrNumber] = useState('')
  const [role, setRole] = useState<Role>('ULTIMATE_RISK_CHAMPION')

  const programmes = org ?? []
  const [programmeId, setProgrammeId] = useState('')
  const selectedProgramme = useMemo(() => programmes.find((p) => p.id === programmeId) ?? null, [programmes, programmeId])
  const [subProgrammeId, setSubProgrammeId] = useState('')
  const selectedSubProgramme = useMemo(
    () => selectedProgramme?.subProgrammes?.find((s) => s.id === subProgrammeId) ?? null,
    [selectedProgramme, subProgrammeId],
  )
  const [unitId, setUnitId] = useState('')

  const needsProgrammeOnly = role === 'ULTIMATE_RISK_CHAMPION' || role === 'RISK_CHAMPION' || role === 'ACCOUNTABLE_RISK_OWNER'
  const needsResponsibleScope = role === 'RESPONSIBLE_RISK_OWNER'

  useEffect(() => {
    if (!programmes.length) return
    if (programmeId) return
    const first = programmes[0]
    const subs = first.subProgrammes ?? []
    setProgrammeId(first.id)
    setSubProgrammeId(subs[0]?.id ?? '')
    setUnitId(subs[0]?.units[0]?.id ?? '')
  }, [programmes, programmeId])

  useEffect(() => {
    if (!selectedProgramme) return
    const subs = selectedProgramme.subProgrammes ?? []
    if (subs.some((s) => s.id === subProgrammeId)) return
    setSubProgrammeId(subs[0]?.id ?? '')
  }, [selectedProgramme, subProgrammeId])

  useEffect(() => {
    if (!selectedSubProgramme) return
    const units = selectedSubProgramme.units ?? []
    if (units.some((u) => u.id === unitId)) return
    setUnitId(units[0]?.id ?? '')
  }, [selectedSubProgramme, unitId])

  const needsSrNumber = role !== 'ADMIN'
  const canCreate =
    Boolean(email.trim()) &&
    Boolean(displayName.trim()) &&
    Boolean(password) &&
    (!needsSrNumber || Boolean(srNumber.trim())) &&
    ((needsProgrammeOnly && Boolean(programmeId)) ||
      (needsResponsibleScope && Boolean(programmeId) && Boolean(subProgrammeId) && Boolean(unitId)) ||
      (!needsProgrammeOnly && !needsResponsibleScope))

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 900 }}>
          Create account
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Create a user and assign a role + scope.
        </Typography>
      </Box>

      {error ? <Alert severity="error">{error}</Alert> : null}

      <Card variant="outlined">
        <CardContent sx={{ display: 'grid', gap: 2 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
            <TextField label="Email" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth />
            <TextField label="Display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} fullWidth />
          </Stack>

          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
            <TextField label="Temporary password" value={password} onChange={(e) => setPassword(e.target.value)} fullWidth />
            <FormControl fullWidth>
              <InputLabel id="role-label">Role</InputLabel>
              <Select labelId="role-label" label="Role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {ROLE_OPTIONS.map((r) => (
                  <MenuItem key={r.id} value={r.id}>
                    {r.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>

          {needsSrNumber ? (
            <TextField label="SR number" value={srNumber} onChange={(e) => setSrNumber(e.target.value)} fullWidth />
          ) : null}

          {needsProgrammeOnly || needsResponsibleScope ? (
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
              <FormControl fullWidth>
                <InputLabel id="programme-label">Programme</InputLabel>
                <Select labelId="programme-label" label="Programme" value={programmeId} onChange={(e) => setProgrammeId(e.target.value as string)}>
                  {programmes.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {needsResponsibleScope ? (
                <>
                  <FormControl fullWidth>
                    <InputLabel id="subprogramme-label">Sub Programme</InputLabel>
                    <Select labelId="subprogramme-label" label="Sub Programme" value={subProgrammeId} onChange={(e) => setSubProgrammeId(e.target.value as string)}>
                      {(selectedProgramme?.subProgrammes ?? []).map((s) => (
                        <MenuItem key={s.id} value={s.id}>
                          {s.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  <FormControl fullWidth>
                    <InputLabel id="unit-label">Unit</InputLabel>
                    <Select labelId="unit-label" label="Unit" value={unitId} onChange={(e) => setUnitId(e.target.value as string)}>
                      {(selectedSubProgramme?.units ?? []).map((u) => (
                        <MenuItem key={u.id} value={u.id}>
                          {u.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </>
              ) : null}
            </Stack>
          ) : (
            <Alert severity="info">This role does not require a programme assignment.</Alert>
          )}
        </CardContent>
        <CardActions sx={{ px: 2, pb: 2 }}>
          <Button
            variant="contained"
            disabled={!canCreate || busy}
            onClick={() => {
              setError(null)
              setBusy(true)
              const assignments =
                role === 'ULTIMATE_RISK_CHAMPION' || role === 'RISK_CHAMPION' || role === 'ACCOUNTABLE_RISK_OWNER'
                  ? [{ programmeId }]
                  : role === 'RESPONSIBLE_RISK_OWNER'
                    ? [{ programmeId, subProgrammeId, unitId }]
                    : []
              void adminCreateUser({
                email: email.trim(),
                displayName: displayName.trim(),
                password,
                role,
                srNumber: needsSrNumber ? srNumber.trim() : undefined,
                assignments,
              })
                .then(() => {
                  setEmail('')
                  setDisplayName('')
                  setPassword('')
                  setSrNumber('')
                })
                .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Failed to create user'))
                .finally(() => setBusy(false))
            }}
          >
            Create account
          </Button>
        </CardActions>
      </Card>
    </Box>
  )
}

