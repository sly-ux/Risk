import { Alert, Box, Button, Card, CardActions, CardContent, FormControl, InputLabel, MenuItem, Select, Typography } from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { fetchOrgTree, type OrgTreeProgramme } from '../storage/orgStorage'

export function MyRegisterHubPage() {
  const { user, assignments, accessibleUnitIds } = useAuth()
  const navigate = useNavigate()

  const [org, setOrg] = useState<OrgTreeProgramme[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setError(null)
    void fetchOrgTree()
      .then((t) => {
        if (!cancelled) setOrg(t)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load')
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Responsible owners: single unit only → no selection UI.
  useEffect(() => {
    if (user?.role !== 'RESPONSIBLE_RISK_OWNER') return
    if (accessibleUnitIds.length !== 1) return
    navigate(`/unit/${accessibleUnitIds[0]}?mode=finalized&chosen=1`, { replace: true })
  }, [user, accessibleUnitIds, navigate])

  const fixedProgrammeId =
    user?.role === 'ACCOUNTABLE_RISK_OWNER' || user?.role === 'ULTIMATE_RISK_CHAMPION'
      ? assignments[0]?.programmeId ?? null
      : null

  const programmes = org ?? []
  const visibleProgrammes = fixedProgrammeId ? programmes.filter((p) => p.id === fixedProgrammeId) : programmes

  const [programmeId, setProgrammeId] = useState<string>(visibleProgrammes[0]?.id ?? '')
  const subProgrammes = useMemo(
    () => visibleProgrammes.find((p) => p.id === programmeId)?.subProgrammes ?? [],
    [visibleProgrammes, programmeId],
  )
  const [subProgrammeId, setSubProgrammeId] = useState<string>(subProgrammes[0]?.id ?? '')
  const units = useMemo(() => {
    const all = subProgrammes.find((s) => s.id === subProgrammeId)?.units ?? []
    return all.filter((u) => accessibleUnitIds.includes(u.id))
  }, [subProgrammes, subProgrammeId, accessibleUnitIds])
  const [unitId, setUnitId] = useState<string>(units[0]?.id ?? '')

  useEffect(() => {
    if (!visibleProgrammes.length) return
    if (programmeId && visibleProgrammes.some((p) => p.id === programmeId)) return
    setProgrammeId(visibleProgrammes[0].id)
  }, [visibleProgrammes, programmeId])

  useEffect(() => {
    if (!subProgrammes.length) return
    if (subProgrammeId && subProgrammes.some((s) => s.id === subProgrammeId)) return
    setSubProgrammeId(subProgrammes[0].id)
  }, [subProgrammes, subProgrammeId])

  useEffect(() => {
    if (!units.length) return
    if (unitId && units.some((u) => u.id === unitId)) return
    setUnitId(units[0].id)
  }, [units, unitId])

  if (!accessibleUnitIds.length) {
    return <Alert severity="warning">Your account currently has no units assigned.</Alert>
  }

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 800 }}>
          Risk registers
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {fixedProgrammeId ? 'Select Sub Programme → Unit to open a register.' : 'Select Programme → Sub Programme → Unit to open a register.'}
        </Typography>
      </Box>

      {error ? <Alert severity="error">{error}</Alert> : null}

      <Card variant="outlined">
        <CardContent sx={{ display: 'grid', gap: 2 }}>
          {!fixedProgrammeId ? (
            <FormControl fullWidth>
              <InputLabel id="programme-label">Programme</InputLabel>
              <Select labelId="programme-label" label="Programme" value={programmeId} onChange={(e) => setProgrammeId(e.target.value as string)}>
                {visibleProgrammes.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          ) : null}

          <FormControl fullWidth>
            <InputLabel id="subprogramme-label">Sub Programme</InputLabel>
            <Select labelId="subprogramme-label" label="Sub Programme" value={subProgrammeId} onChange={(e) => setSubProgrammeId(e.target.value as string)}>
              {subProgrammes.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth>
            <InputLabel id="unit-label">Unit</InputLabel>
            <Select labelId="unit-label" label="Unit" value={unitId} onChange={(e) => setUnitId(e.target.value as string)}>
              {units.map((u) => (
                <MenuItem key={u.id} value={u.id}>
                  {u.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </CardContent>
        <CardActions sx={{ px: 2, pb: 2 }}>
          <Button variant="contained" disabled={!unitId} onClick={() => navigate(`/unit/${unitId}?mode=finalized&chosen=1`)}>
            Open register
          </Button>
        </CardActions>
      </Card>
    </Box>
  )
}

