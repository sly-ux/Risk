import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Typography,
} from '@mui/material'
import { useEffect, useState } from 'react'
import { Link as RouterLink, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { RiskRegisterTable } from '../components/RiskRegisterTable'
import { getRegister, listRegisters, upsertRegister } from '../storage/registerStorage'
import type { RiskRegisterRow } from '../types'
import { fetchOrgTree } from '../storage/orgStorage'
import { fetchUnitOwners } from '../storage/unitOwnersStorage'

const VIEW_ONLY_ROLES = new Set(['ULTIMATE_RISK_CHAMPION', 'RISK_CHAMPION', 'AUDITOR'])
const CAN_MANAGE_ROLES = new Set(['ACCOUNTABLE_RISK_OWNER', 'ADMIN', 'RESPONSIBLE_RISK_OWNER'])

export function UnitRegisterPage() {
  const { user, accessibleUnitIds } = useAuth()
  const { unitId = '' } = useParams()
  const [search, setSearch] = useSearchParams()

  const role = user?.role
  const mode = search.get('mode') ?? 'finalized'
  const registerId = search.get('id') ?? ''

  const canManage = Boolean(role && CAN_MANAGE_ROLES.has(role))
  const viewOnly = Boolean(role && VIEW_ONLY_ROLES.has(role))

  const canAccessUnit = Boolean(accessibleUnitIds.includes(unitId))
  if (!canAccessUnit) {
    return <Alert severity="error">You do not have access to this unit.</Alert>
  }

  // Responsible owners should never see the draft chooser flow.
  if (canManage && mode === 'finalized' && !search.get('chosen') && role !== 'RESPONSIBLE_RISK_OWNER') {
    return <Navigate to={`/unit/${unitId}/choose`} replace />
  }

  return (
    <UnitRegisterInner
      key={`${unitId}:${mode}:${registerId}`}
      unitId={unitId}
      role={role ?? 'ULTIMATE_RISK_CHAMPION'}
      userName={user?.displayName ?? ''}
      userSrNumber={user?.srNumber ?? null}
      mode={mode === 'draft' ? 'draft' : 'finalized'}
      registerId={registerId}
      canManage={canManage}
      viewOnly={viewOnly}
      setSearch={setSearch}
    />
  )
}

function UnitRegisterInner({
  unitId,
  role,
  userName,
  userSrNumber,
  mode,
  registerId,
  canManage,
  viewOnly,
  setSearch,
}: {
  unitId: string
  role: string
  userName: string
  userSrNumber: string | null
  mode: 'draft' | 'finalized'
  registerId: string
  canManage: boolean
  viewOnly: boolean
  setSearch: (nextInit: (prev: URLSearchParams) => URLSearchParams) => void
}) {
  const [unitName, setUnitName] = useState<string>(unitId)
  const [owners, setOwners] = useState<Awaited<ReturnType<typeof fetchUnitOwners>> | null>(null)
  const [finalized, setFinalized] = useState<any>(null)
  const [draft, setDraft] = useState<Awaited<ReturnType<typeof getRegister>>>(null)
  const [error, setError] = useState<string | null>(null)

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

    void fetchUnitOwners(unitId)
      .then((o) => {
        if (!cancelled) setOwners(o)
      })
      .catch(() => {
        if (!cancelled) setOwners(null)
      })

    if (mode === 'finalized' && registerId) {
      void getRegister(registerId)
        .then((r) => {
          if (!cancelled) setFinalized(r as any)
        })
        .catch((e: unknown) => {
          if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load register')
        })
    } else {
      void listRegisters(unitId, 'finalized')
        .then((regs) => {
          if (!cancelled) setFinalized(regs[0] ?? null)
        })
        .catch((e: unknown) => {
          if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load register')
        })
    }

    if (mode === 'draft' && registerId) {
      void getRegister(registerId)
        .then((r) => {
          if (!cancelled) setDraft(r)
        })
        .catch((e: unknown) => {
          if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load draft')
        })
    } else {
      setDraft(null)
    }

    return () => {
      cancelled = true
    }
  }, [mode, registerId, unitId])

  const effective = mode === 'draft' ? draft : finalized

  const [rows, setRows] = useState<RiskRegisterRow[]>(
    effective?.rows ?? [
      {
        Objective: 'Improve service availability',
        'Risk Title': 'Extended system downtime',
        'Risk Description': 'Critical systems unavailable beyond acceptable thresholds.',
        'Contributing Factor': 'Aging infrastructure and single points of failure.',
        'Risk Effect': 'Service disruption and reputational damage.',
        'Existing Control': 'Routine maintenance and monitoring.',
        'Risk Likelihood': 'Medium',
        'Risk Impact': 'High',
        'Risk Rating': 'High',
        'Risk Indicator': 'Incidents per month',
        'Risk Response Strategy': 'Mitigate',
        'Target Date': '2026-06-30',
      },
    ],
  )

  useEffect(() => {
    if (effective?.rows) setRows(effective.rows)
  }, [effective?.id])

  const isDraft = mode === 'draft'
  const canEditDraft = isDraft && (role === 'ACCOUNTABLE_RISK_OWNER' || role === 'ADMIN')
  const canFinalize = isDraft && (role === 'ACCOUNTABLE_RISK_OWNER' || role === 'ADMIN')
  const canFillActions = !isDraft && role === 'RESPONSIBLE_RISK_OWNER'
  const ACTION_COLS = new Set(['Actions Required', 'Actions Taken', 'Action Date'])

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="h5" sx={{ fontWeight: 800 }}>
          {unitName} — Risk Register
        </Typography>
        <Chip
          label={isDraft ? 'Draft' : 'Finalized'}
          color={isDraft ? 'warning' : 'success'}
          size="small"
        />
      </Box>

      {canManage ? (
        <Card variant="outlined">
          <CardContent sx={{ display: 'grid', gap: 1.25 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
              Quick actions
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button component={RouterLink} to={`/unit/${unitId}/choose`} variant="outlined">
                Choose view / create
              </Button>
              <Button component={RouterLink} to={`/unit/${unitId}/drafts`} variant="outlined">
                Unfinished drafts
              </Button>
              <Button component={RouterLink} to={`/unit/${unitId}/history`} variant="outlined">
                Completed history
              </Button>
            </Box>
          </CardContent>
        </Card>
      ) : null}

      {viewOnly ? (
        <Alert severity="info">
          You have view-only access. You can download the register, but not populate it.
        </Alert>
      ) : null}

      {error ? <Alert severity="error">{error}</Alert> : null}

      {isDraft && !draft ? (
        <Alert severity="warning">
          Draft not found. Go to{' '}
          <RouterLink to={`/unit/${unitId}/drafts`}>Unfinished drafts</RouterLink>.
        </Alert>
      ) : null}

      <Divider />

      <RiskRegisterTable
        rows={rows}
        onChangeRows={
          canEditDraft || canFillActions
            ? (next) => {
                setRows(next)
                if (draft) {
                  void upsertRegister({ ...draft, rows: next })
                }
                if (!draft && finalized) {
                  void upsertRegister({ ...finalized, rows: next })
                }
              }
            : undefined
        }
        mode={canEditDraft || canFillActions ? 'edit' : 'view'}
        canAddRow={canEditDraft}
        canEditCell={({ column, row }) => {
          if (canEditDraft) return !ACTION_COLS.has(column)
          if (canFillActions) return ACTION_COLS.has(column) && !(row[column] ?? '').trim()
          return false
        }}
        downloadName={`${unitName}-risk-register.csv`}
        downloadDocxName={`${unitName}-risk-register.docx`}
        docxTitle={`${unitName} — Risk Register`}
        docxContext={{
          unitName,
          registerStatus: mode,
          preparedByName: userName,
          preparedByRole: role.replaceAll('_', ' '),
          preparedBySrNumber: userSrNumber,
          // Header allocations from account assignments (display names).
          subUnitName: owners?.subProgramme?.name ?? 'N/A',
          programme: owners?.programme?.name ?? 'N/A',
          subProgramme: owners?.subProgramme?.name ?? 'N/A',
          responsibleRiskOwner: owners?.owners?.responsible?.[0]?.displayName ?? 'N/A',
          accountableRiskOwner: owners?.owners?.accountable?.[0]?.displayName ?? 'N/A',
          ultimateRiskOwner: owners?.owners?.ultimate?.[0]?.displayName ?? 'N/A',
        }}
      />

      {canFinalize ? (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            color="success"
            variant="contained"
            onClick={() => {
              if (!draft) return
              void upsertRegister({ ...draft, status: 'finalized', title: 'Finalized register', rows })
              setSearch((prev) => {
                const next = new URLSearchParams(prev)
                next.set('mode', 'finalized')
                next.delete('id')
                next.set('chosen', '1')
                return next
              })
            }}
          >
            Finalize this register
          </Button>
        </Box>
      ) : null}
    </Box>
  )
}

