import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Typography,
} from '@mui/material'
import { Link as RouterLink, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { createEmptyDraft, listRegisters } from '../storage/registerStorage'
import { fetchOrgTree } from '../storage/orgStorage'

export function UnitEntryChooserPage() {
  const { user, accessibleUnitIds } = useAuth()
  const { unitId = '' } = useParams()
  const navigate = useNavigate()

  const canAccessUnit = Boolean(accessibleUnitIds.includes(unitId))
  const isManager = user?.role === 'ACCOUNTABLE_RISK_OWNER' || user?.role === 'ADMIN'

  if (!canAccessUnit) {
    return <Alert severity="error">You do not have access to this unit.</Alert>
  }

  if (!isManager) {
    return <Navigate to={`/unit/${unitId}`} replace />
  }

  const [hasFinalized, setHasFinalized] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [unitName, setUnitName] = useState(unitId)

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
        if (!cancelled) setHasFinalized(r.length > 0)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load')
      })
    return () => {
      cancelled = true
    }
  }, [unitId])

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 800 }}>
          {unitName} — Choose action
        </Typography>
        <Typography variant="body2" color="text.secondary">
          As an Accountable/Responsible Risk Owner, you can either view the finalized register or create a new one.
        </Typography>
      </Box>

      {error ? <Alert severity="error">{error}</Alert> : null}

      <Card>
        <CardContent sx={{ display: 'grid', gap: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
            View finalized
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Open the latest finalized register (read-only, with download).
          </Typography>
        </CardContent>
        <CardActions sx={{ px: 2, pb: 2 }}>
          <Button
            variant="contained"
            disabled={!hasFinalized}
            onClick={() => navigate(`/unit/${unitId}?mode=finalized&chosen=1`)}
          >
            View finalized
          </Button>
          {!hasFinalized ? (
            <Typography variant="caption" color="text.secondary">
              No finalized register found yet.
            </Typography>
          ) : null}
        </CardActions>
      </Card>

      <Card>
        <CardContent sx={{ display: 'grid', gap: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
            Create a new register
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Start a new draft and populate the table. Accountable owners can finalize when ready.
          </Typography>
        </CardContent>
        <CardActions sx={{ px: 2, pb: 2 }}>
          <Button
            variant="outlined"
            onClick={async () => {
              const draft = await createEmptyDraft(unitId)
              navigate(`/unit/${unitId}?mode=draft&id=${encodeURIComponent(draft.id)}&chosen=1`)
            }}
          >
            Create new draft
          </Button>
          <Button component={RouterLink} to={`/unit/${unitId}/drafts`} variant="text">
            View drafts
          </Button>
          <Button component={RouterLink} to={`/unit/${unitId}/history`} variant="text">
            Completed history
          </Button>
        </CardActions>
      </Card>
    </Box>
  )
}

