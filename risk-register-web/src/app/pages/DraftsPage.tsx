import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Typography,
} from '@mui/material'
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { createEmptyDraft, listRegisters } from '../storage/registerStorage'
import { fetchOrgTree } from '../storage/orgStorage'

export function DraftsPage() {
  const { user, accessibleUnitIds } = useAuth()
  const { unitId = '' } = useParams()
  const navigate = useNavigate()

  const canAccessUnit = Boolean(accessibleUnitIds.includes(unitId))
  const isManager = user?.role === 'ACCOUNTABLE_RISK_OWNER' || user?.role === 'RESPONSIBLE_RISK_OWNER' || user?.role === 'ADMIN'

  if (!canAccessUnit) return <Alert severity="error">You do not have access to this unit.</Alert>
  if (!isManager) return <Alert severity="info">View-only users do not have drafts.</Alert>

  const [drafts, setDrafts] = useState<Awaited<ReturnType<typeof listRegisters>>>([])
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

    void listRegisters(unitId, 'draft')
      .then((d) => {
        if (!cancelled) setDrafts(d)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load drafts')
      })
    return () => {
      cancelled = true
    }
  }, [unitId])

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            {unitName} — Unfinished drafts
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Continue working on a draft, or start a new one.
          </Typography>
        </Box>
        <Button
          variant="contained"
          onClick={async () => {
            const draft = await createEmptyDraft(unitId)
            navigate(`/unit/${unitId}?mode=draft&id=${encodeURIComponent(draft.id)}&chosen=1`)
          }}
        >
          New draft
        </Button>
      </Box>

      {error ? <Alert severity="error">{error}</Alert> : null}

      {drafts.length === 0 ? (
        <Alert severity="info">No drafts found yet.</Alert>
      ) : (
        drafts.map((d) => (
          <Card key={d.id} variant="outlined">
            <CardContent sx={{ display: 'grid', gap: 0.25 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                {d.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Last updated: {new Date(d.updatedAt).toLocaleString()}
              </Typography>
            </CardContent>
            <CardActions sx={{ px: 2, pb: 2 }}>
              <Button
                variant="outlined"
                onClick={() =>
                  navigate(`/unit/${unitId}?mode=draft&id=${encodeURIComponent(d.id)}&chosen=1`)
                }
              >
                Open draft
              </Button>
              <Button component={RouterLink} to={`/unit/${unitId}/choose`} variant="text">
                Back
              </Button>
            </CardActions>
          </Card>
        ))
      )}
    </Box>
  )
}

