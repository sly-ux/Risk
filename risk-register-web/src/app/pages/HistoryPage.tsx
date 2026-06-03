import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { listRegisters } from '../storage/registerStorage'
import { fetchOrgTree } from '../storage/orgStorage'

function localDateKeyFromIso(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function HistoryPage() {
  const { accessibleUnitIds } = useAuth()
  const { unitId = '' } = useParams()
  const navigate = useNavigate()

  const canAccessUnit = Boolean(accessibleUnitIds.includes(unitId))
  if (!canAccessUnit) return <Alert severity="error">You do not have access to this unit.</Alert>

  const [completed, setCompleted] = useState<Awaited<ReturnType<typeof listRegisters>>>([])
  const [error, setError] = useState<string | null>(null)
  const [unitName, setUnitName] = useState(unitId)
  const [titleFilter, setTitleFilter] = useState('')
  const [finalizedDate, setFinalizedDate] = useState('')

  useEffect(() => {
    let cancelled = false
    setError(null)

    void fetchOrgTree()
      .then((tree) => {
        if (cancelled) return
        for (const p of tree) {
          for (const s of p.subProgrammes ?? []) {
            const u = (s.units ?? []).find((x) => x.id === unitId)
            if (u) {
              setUnitName(u.name)
              return
            }
          }
        }
        setUnitName(unitId)
      })
      .catch(() => setUnitName(unitId))

    void listRegisters(unitId, 'finalized')
      .then((r) => {
        if (!cancelled) setCompleted(r)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load history')
      })
    return () => {
      cancelled = true
    }
  }, [unitId])

  const filteredCompleted = useMemo(() => {
    const tq = titleFilter.trim().toLowerCase()
    return completed.filter((r) => {
      if (tq && !r.title.toLowerCase().includes(tq)) return false
      if (finalizedDate && localDateKeyFromIso(r.updatedAt) !== finalizedDate) return false
      return true
    })
  }, [completed, titleFilter, finalizedDate])

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 800 }}>
          {unitName} — Completed history
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Previously finalized registers for this unit.
        </Typography>
      </Box>

      {error ? <Alert severity="error">{error}</Alert> : null}

      {completed.length === 0 ? (
        <Alert severity="info">No finalized registers found yet.</Alert>
      ) : (
        <>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5 }}>
              Search
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap flexWrap="wrap" alignItems={{ sm: 'center' }}>
              <TextField
                label="Register name"
                value={titleFilter}
                onChange={(e) => setTitleFilter(e.target.value)}
                size="small"
                sx={{ minWidth: { sm: 240 }, flex: { sm: '1 1 200px' } }}
              />
              <TextField
                label="Finalized date"
                type="date"
                value={finalizedDate}
                onChange={(e) => setFinalizedDate(e.target.value)}
                size="small"
                InputLabelProps={{ shrink: true }}
                sx={{ width: { xs: '100%', sm: 180 } }}
              />
              <Button
                variant="text"
                onClick={() => {
                  setTitleFilter('')
                  setFinalizedDate('')
                }}
              >
                Clear
              </Button>
            </Stack>
          </Paper>

          <Typography variant="body2" color="text.secondary">
            Showing {filteredCompleted.length} of {completed.length}
          </Typography>

          {filteredCompleted.length === 0 ? (
            <Alert severity="info">No registers match your search.</Alert>
          ) : (
            filteredCompleted.map((r) => (
              <Card key={r.id} variant="outlined">
                <CardContent sx={{ display: 'grid', gap: 0.25 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                    {r.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Finalized: {new Date(r.updatedAt).toLocaleString()}
                  </Typography>
                </CardContent>
                <CardActions sx={{ px: 2, pb: 2 }}>
                  <Button
                    variant="outlined"
                    onClick={() => navigate(`/unit/${unitId}?mode=finalized&id=${encodeURIComponent(r.id)}&chosen=1`)}
                  >
                    Preview
                  </Button>
                  <Button component={RouterLink} to={`/unit/${unitId}/choose`} variant="text">
                    Back
                  </Button>
                </CardActions>
              </Card>
            ))
          )}
        </>
      )}
    </Box>
  )
}

