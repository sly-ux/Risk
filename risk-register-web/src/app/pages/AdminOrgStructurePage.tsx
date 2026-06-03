import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import {
  adminCreateProgramme,
  adminCreateSubProgramme,
  adminCreateUnit,
  adminDeleteProgramme,
  adminDeleteSubProgramme,
  adminDeleteUnit,
  adminUpdateProgramme,
  adminUpdateSubProgramme,
  adminUpdateUnit,
  fetchOrgTree,
  type OrgTreeProgramme,
} from '../storage/orgStorage'

type EditTarget =
  | { kind: 'programme'; id: string; name: string }
  | { kind: 'sub'; id: string; name: string; programmeId: string }
  | { kind: 'unit'; id: string; name: string; programmeId: string; subProgrammeId: string }

export function AdminOrgStructurePage() {
  const { user } = useAuth()
  if (user?.role !== 'ADMIN') return <Alert severity="error">You do not have access to Administration.</Alert>

  const [org, setOrg] = useState<OrgTreeProgramme[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [progName, setProgName] = useState('')
  const [progId, setProgId] = useState('')

  const [subName, setSubName] = useState('')
  const [subId, setSubId] = useState('')
  const [subProgrammeId, setSubProgrammeId] = useState('')

  const [unitName, setUnitName] = useState('')
  const [unitIdCustom, setUnitIdCustom] = useState('')
  const [unitProgrammeId, setUnitProgrammeId] = useState('')
  const [unitSubProgrammeId, setUnitSubProgrammeId] = useState('')
  const [editing, setEditing] = useState<EditTarget | null>(null)

  const reload = useCallback(() => {
    setError(null)
    return fetchOrgTree()
      .then(setOrg)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Failed to load organisation'))
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const programmes = org ?? []
  const unitSubOptions = useMemo(() => {
    const p = programmes.find((x) => x.id === unitProgrammeId)
    return p?.subProgrammes ?? []
  }, [programmes, unitProgrammeId])

  useEffect(() => {
    if (!programmes.length) return
    if (!subProgrammeId) setSubProgrammeId(programmes[0].id)
    if (!unitProgrammeId) setUnitProgrammeId(programmes[0].id)
  }, [programmes, subProgrammeId, unitProgrammeId])

  useEffect(() => {
    if (!unitSubOptions.length) {
      setUnitSubProgrammeId('')
      return
    }
    if (!unitSubOptions.some((s) => s.id === unitSubProgrammeId)) {
      setUnitSubProgrammeId(unitSubOptions[0].id)
    }
  }, [unitSubOptions, unitSubProgrammeId])

  const run = (action: () => Promise<void>, okMessage: string) => {
    setError(null)
    setSuccess(null)
    setBusy(true)
    void action()
      .then(() => {
        setSuccess(okMessage)
        setEditing(null)
        return reload()
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Request failed'))
      .finally(() => setBusy(false))
  }

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 900 }}>
          Organisation structure
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Add, edit, or remove programmes, sub-programmes, and units. Delete children before parents (units before
          sub-programmes, sub-programmes before programmes).
        </Typography>
      </Box>

      {error ? <Alert severity="error">{error}</Alert> : null}
      {success ? <Alert severity="success">{success}</Alert> : null}

      <Card variant="outlined">
        <CardContent sx={{ display: 'grid', gap: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
            Add programme
          </Typography>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
            <TextField label="Programme name" value={progName} onChange={(e) => setProgName(e.target.value)} fullWidth required />
            <TextField
              label="Custom ID (optional)"
              value={progId}
              onChange={(e) => setProgId(e.target.value)}
              fullWidth
              helperText="Leave blank to auto-generate"
            />
          </Stack>
        </CardContent>
        <CardActions sx={{ px: 2, pb: 2 }}>
          <Button
            variant="contained"
            disabled={busy || !progName.trim()}
            onClick={() =>
              run(async () => {
                await adminCreateProgramme({ name: progName.trim(), ...(progId.trim() ? { id: progId.trim() } : {}) })
                setProgName('')
                setProgId('')
              }, 'Programme added.')
            }
          >
            Add programme
          </Button>
        </CardActions>
      </Card>

      <Card variant="outlined">
        <CardContent sx={{ display: 'grid', gap: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
            Add sub-programme
          </Typography>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
            <FormControl fullWidth required>
              <InputLabel id="sub-prog-parent">Parent programme</InputLabel>
              <Select
                labelId="sub-prog-parent"
                label="Parent programme"
                value={subProgrammeId}
                onChange={(e) => setSubProgrammeId(e.target.value)}
              >
                {programmes.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField label="Sub-programme name" value={subName} onChange={(e) => setSubName(e.target.value)} fullWidth required />
            <TextField
              label="Custom ID (optional)"
              value={subId}
              onChange={(e) => setSubId(e.target.value)}
              fullWidth
              helperText="Leave blank to auto-generate"
            />
          </Stack>
        </CardContent>
        <CardActions sx={{ px: 2, pb: 2 }}>
          <Button
            variant="contained"
            disabled={busy || !subName.trim() || !subProgrammeId}
            onClick={() =>
              run(async () => {
                await adminCreateSubProgramme({
                  name: subName.trim(),
                  programmeId: subProgrammeId,
                  ...(subId.trim() ? { id: subId.trim() } : {}),
                })
                setSubName('')
                setSubId('')
              }, 'Sub-programme added.')
            }
          >
            Add sub-programme
          </Button>
        </CardActions>
      </Card>

      <Card variant="outlined">
        <CardContent sx={{ display: 'grid', gap: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
            Add unit
          </Typography>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
            <FormControl fullWidth required>
              <InputLabel id="unit-prog">Programme</InputLabel>
              <Select labelId="unit-prog" label="Programme" value={unitProgrammeId} onChange={(e) => setUnitProgrammeId(e.target.value)}>
                {programmes.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth required disabled={!unitSubOptions.length}>
              <InputLabel id="unit-sub">Sub-programme</InputLabel>
              <Select
                labelId="unit-sub"
                label="Sub-programme"
                value={unitSubProgrammeId}
                onChange={(e) => setUnitSubProgrammeId(e.target.value)}
              >
                {unitSubOptions.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField label="Unit name" value={unitName} onChange={(e) => setUnitName(e.target.value)} fullWidth required />
            <TextField
              label="Custom ID (optional)"
              value={unitIdCustom}
              onChange={(e) => setUnitIdCustom(e.target.value)}
              fullWidth
              helperText="Leave blank to auto-generate"
            />
          </Stack>
        </CardContent>
        <CardActions sx={{ px: 2, pb: 2 }}>
          <Button
            variant="contained"
            disabled={busy || !unitName.trim() || !unitSubProgrammeId}
            onClick={() =>
              run(async () => {
                await adminCreateUnit({
                  name: unitName.trim(),
                  subProgrammeId: unitSubProgrammeId,
                  ...(unitIdCustom.trim() ? { id: unitIdCustom.trim() } : {}),
                })
                setUnitName('')
                setUnitIdCustom('')
              }, 'Unit added.')
            }
          >
            Add unit
          </Button>
        </CardActions>
      </Card>

      <Divider />

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
          Current structure
        </Typography>
        <Button variant="outlined" onClick={() => void reload()} disabled={busy}>
          Refresh
        </Button>
      </Box>

      {!org ? (
        <Typography variant="body2" color="text.secondary">
          Loading…
        </Typography>
      ) : programmes.length === 0 ? (
        <Alert severity="info">No programmes yet. Add one above.</Alert>
      ) : (
        programmes.map((p) => {
          const editingProg = editing?.kind === 'programme' && editing.id === p.id
          return (
            <Card key={p.id} variant="outlined">
              <CardContent sx={{ display: 'grid', gap: 1.5 }}>
                {editingProg ? (
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="flex-start">
                    <TextField
                      label="Programme name"
                      size="small"
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      fullWidth
                    />
                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        variant="contained"
                        disabled={busy || !editing.name.trim()}
                        onClick={() =>
                          run(async () => {
                            await adminUpdateProgramme(p.id, { name: editing.name.trim() })
                          }, 'Programme updated.')
                        }
                      >
                        Save
                      </Button>
                      <Button size="small" onClick={() => setEditing(null)} disabled={busy}>
                        Cancel
                      </Button>
                    </Stack>
                  </Stack>
                ) : (
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 900 }}>
                        {p.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        ID: {p.id}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={busy}
                        onClick={() => setEditing({ kind: 'programme', id: p.id, name: p.name })}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        variant="outlined"
                        disabled={busy}
                        onClick={() => {
                          if (!window.confirm(`Delete programme "${p.name}"?`)) return
                          run(async () => {
                            await adminDeleteProgramme(p.id)
                          }, 'Programme deleted.')
                        }}
                      >
                        Delete
                      </Button>
                    </Stack>
                  </Box>
                )}

                {(p.subProgrammes ?? []).length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    No sub-programmes
                  </Typography>
                ) : (
                  (p.subProgrammes ?? []).map((s) => {
                    const editingSub = editing?.kind === 'sub' && editing.id === s.id
                    return (
                      <Box key={s.id} sx={{ pl: 2, borderLeft: '2px solid', borderColor: 'divider', display: 'grid', gap: 1 }}>
                        {editingSub ? (
                          <Stack spacing={1}>
                            <TextField
                              label="Sub-programme name"
                              size="small"
                              value={editing.name}
                              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                              fullWidth
                            />
                            <FormControl size="small" fullWidth>
                              <InputLabel id={`sub-parent-${s.id}`}>Parent programme</InputLabel>
                              <Select
                                labelId={`sub-parent-${s.id}`}
                                label="Parent programme"
                                value={editing.programmeId}
                                onChange={(e) => setEditing({ ...editing, programmeId: e.target.value })}
                              >
                                {programmes.map((prog) => (
                                  <MenuItem key={prog.id} value={prog.id}>
                                    {prog.name}
                                  </MenuItem>
                                ))}
                              </Select>
                            </FormControl>
                            <Stack direction="row" spacing={1}>
                              <Button
                                size="small"
                                variant="contained"
                                disabled={busy || !editing.name.trim()}
                                onClick={() =>
                                  run(async () => {
                                    await adminUpdateSubProgramme(s.id, {
                                      name: editing.name.trim(),
                                      programmeId: editing.programmeId,
                                    })
                                  }, 'Sub-programme updated.')
                                }
                              >
                                Save
                              </Button>
                              <Button size="small" onClick={() => setEditing(null)} disabled={busy}>
                                Cancel
                              </Button>
                            </Stack>
                          </Stack>
                        ) : (
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
                            <Box>
                              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                {s.name}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                Sub-programme ID: {s.id}
                              </Typography>
                            </Box>
                            <Stack direction="row" spacing={1}>
                              <Button
                                size="small"
                                variant="outlined"
                                disabled={busy}
                                onClick={() =>
                                  setEditing({
                                    kind: 'sub',
                                    id: s.id,
                                    name: s.name,
                                    programmeId: s.programmeId || p.id,
                                  })
                                }
                              >
                                Edit
                              </Button>
                              <Button
                                size="small"
                                color="error"
                                variant="outlined"
                                disabled={busy}
                                onClick={() => {
                                  if (!window.confirm(`Delete sub-programme "${s.name}"?`)) return
                                  run(async () => {
                                    await adminDeleteSubProgramme(s.id)
                                  }, 'Sub-programme deleted.')
                                }}
                              >
                                Delete
                              </Button>
                            </Stack>
                          </Box>
                        )}

                        {(s.units ?? []).length === 0 ? (
                          <Typography variant="caption" color="text.secondary">
                            No units
                          </Typography>
                        ) : (
                          <Box component="ul" sx={{ m: 0, pl: 2, display: 'grid', gap: 1 }}>
                            {(s.units ?? []).map((u) => {
                              const editingUnit = editing?.kind === 'unit' && editing.id === u.id
                              const unitEditSubs = programmes.find((pr) => pr.id === (editingUnit ? editing.programmeId : p.id))?.subProgrammes ?? []
                              return (
                                <Box component="li" key={u.id} sx={{ listStyle: 'disc' }}>
                                  {editingUnit ? (
                                    <Stack spacing={1} sx={{ py: 0.5 }}>
                                      <TextField
                                        label="Unit name"
                                        size="small"
                                        value={editing.name}
                                        onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                                        fullWidth
                                      />
                                      <FormControl size="small" fullWidth>
                                        <InputLabel id={`unit-prog-${u.id}`}>Programme</InputLabel>
                                        <Select
                                          labelId={`unit-prog-${u.id}`}
                                          label="Programme"
                                          value={editing.programmeId}
                                          onChange={(e) => {
                                            const nextProgId = e.target.value
                                            const subs = programmes.find((pr) => pr.id === nextProgId)?.subProgrammes ?? []
                                            setEditing({
                                              ...editing,
                                              programmeId: nextProgId,
                                              subProgrammeId: subs[0]?.id ?? '',
                                            })
                                          }}
                                        >
                                          {programmes.map((prog) => (
                                            <MenuItem key={prog.id} value={prog.id}>
                                              {prog.name}
                                            </MenuItem>
                                          ))}
                                        </Select>
                                      </FormControl>
                                      <FormControl size="small" fullWidth disabled={!unitEditSubs.length}>
                                        <InputLabel id={`unit-sub-${u.id}`}>Sub-programme</InputLabel>
                                        <Select
                                          labelId={`unit-sub-${u.id}`}
                                          label="Sub-programme"
                                          value={editing.subProgrammeId}
                                          onChange={(e) => setEditing({ ...editing, subProgrammeId: e.target.value })}
                                        >
                                          {unitEditSubs.map((sub) => (
                                            <MenuItem key={sub.id} value={sub.id}>
                                              {sub.name}
                                            </MenuItem>
                                          ))}
                                        </Select>
                                      </FormControl>
                                      <Stack direction="row" spacing={1}>
                                        <Button
                                          size="small"
                                          variant="contained"
                                          disabled={busy || !editing.name.trim() || !editing.subProgrammeId}
                                          onClick={() =>
                                            run(async () => {
                                              await adminUpdateUnit(u.id, {
                                                name: editing.name.trim(),
                                                subProgrammeId: editing.subProgrammeId,
                                              })
                                            }, 'Unit updated.')
                                          }
                                        >
                                          Save
                                        </Button>
                                        <Button size="small" onClick={() => setEditing(null)} disabled={busy}>
                                          Cancel
                                        </Button>
                                      </Stack>
                                    </Stack>
                                  ) : (
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
                                      <Box>
                                        <Typography variant="body2">{u.name}</Typography>
                                        <Typography variant="caption" color="text.secondary">
                                          Unit ID: {u.id}
                                        </Typography>
                                      </Box>
                                      <Stack direction="row" spacing={1}>
                                        <Button
                                          size="small"
                                          variant="outlined"
                                          disabled={busy}
                                          onClick={() =>
                                            setEditing({
                                              kind: 'unit',
                                              id: u.id,
                                              name: u.name,
                                              programmeId: p.id,
                                              subProgrammeId: s.id,
                                            })
                                          }
                                        >
                                          Edit
                                        </Button>
                                        <Button
                                          size="small"
                                          color="error"
                                          variant="outlined"
                                          disabled={busy}
                                          onClick={() => {
                                            if (!window.confirm(`Delete unit "${u.name}"?`)) return
                                            run(async () => {
                                              await adminDeleteUnit(u.id)
                                            }, 'Unit deleted.')
                                          }}
                                        >
                                          Delete
                                        </Button>
                                      </Stack>
                                    </Box>
                                  )}
                                </Box>
                              )
                            })}
                          </Box>
                        )}
                      </Box>
                    )
                  })
                )}
              </CardContent>
            </Card>
          )
        })
      )}
    </Box>
  )
}
