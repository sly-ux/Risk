import {
  Box,
  Button,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
} from '@mui/material'
import DownloadIcon from '@mui/icons-material/Download'
import AddIcon from '@mui/icons-material/Add'
import CallSplitIcon from '@mui/icons-material/CallSplit'
import { RISK_REGISTER_COLUMNS, type RiskRegisterRow } from '../types'
import { exportRiskRegisterToDocx } from '../export/exportDocx'
import { exportRiskRegisterToDocxUsingTemplate } from '../export/exportDocxFromTemplate'
import { formatStoredValueForDateInput } from './registerDateInput'

const DATE_PICKER_COLUMNS = new Set(['Target Date', 'Action Date'])
const COLOR_PICKER_COLUMNS = new Set(['Risk Indicator'])

function normalizeColumnKey(value: string) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9]/g, '')
}

function canonicalColumnName(column: string): string {
  const n = normalizeColumnKey(column)
  if (n === 'actions') return 'Actions Taken'
  return column
}

function getCellValue(row: RiskRegisterRow, column: string) {
  const canonical = canonicalColumnName(column)
  const direct = String(row?.[canonical] ?? row?.[column] ?? '')
  if (direct) return direct
  const target = normalizeColumnKey(canonical)
  for (const key of Object.keys(row)) {
    const nk = normalizeColumnKey(key)
    if (nk === target) return String(row[key] ?? '')
    if (target === 'actionstaken' && nk === 'actions') return String(row[key] ?? '')
  }
  return ''
}

function setCellValue(row: RiskRegisterRow, column: string, value: string): RiskRegisterRow {
  const canonical = canonicalColumnName(column)
  const target = normalizeColumnKey(canonical)
  const next: RiskRegisterRow = { ...row, [canonical]: value }
  for (const key of Object.keys(next)) {
    const nk = normalizeColumnKey(key)
    if (key !== canonical && (nk === target || (target === 'actionstaken' && nk === 'actions'))) {
      delete next[key]
    }
  }
  return next
}

function toCsv(rows: RiskRegisterRow[]) {
  const header = [...RISK_REGISTER_COLUMNS]
  const escape = (v: string) => `"${String(v ?? '').replaceAll('"', '""')}"`
  const lines = [
    header.map(escape).join(','),
    ...rows.map((r) => header.map((c) => escape(getCellValue(r, c))).join(',')),
  ]
  return lines.join('\n')
}

export function RiskRegisterTable({
  rows,
  onChangeRows,
  mode,
  canEditCell,
  canAddRow = true,
  downloadName = 'risk-register.csv',
  downloadDocxName = 'risk-register.docx',
  docxTitle = 'Risk Register',
  docxContext,
}: {
  rows: RiskRegisterRow[]
  onChangeRows?: (rows: RiskRegisterRow[]) => void
  mode: 'view' | 'edit'
  canEditCell?: (args: { column: string; rowIndex: number; row: RiskRegisterRow }) => boolean
  canAddRow?: boolean
  downloadName?: string
  downloadDocxName?: string
  docxTitle?: string
  docxContext?: {
    unitName?: string
    registerStatus?: string
    preparedByName?: string
    preparedByRole?: string
    preparedBySrNumber?: string | null
    programme?: string
    subProgramme?: string
    subUnitName?: string
    responsibleRiskOwner?: string
    accountableRiskOwner?: string
    ultimateRiskOwner?: string
  }
}) {
  const itTemplateColumns = RISK_REGISTER_COLUMNS

  const isEditable = mode === 'edit' && Boolean(onChangeRows)
  const globalIndicatorColor =
    rows.find((r) => /^#[0-9a-fA-F]{6}$/.test(getCellValue(r, 'Risk Indicator').trim()))
      ? getCellValue(
          rows.find((r) => /^#[0-9a-fA-F]{6}$/.test(getCellValue(r, 'Risk Indicator').trim()))!,
          'Risk Indicator',
        ).trim()
      : '#ff0000'

  function insertChildRow(afterIndex: number, copyThroughColumn: string) {
    if (!onChangeRows) return
    const nextRow: RiskRegisterRow = Object.fromEntries(RISK_REGISTER_COLUMNS.map((c) => [c, ''])) as RiskRegisterRow
    const parent = rows[afterIndex] ?? ({} as RiskRegisterRow)
    for (const c of RISK_REGISTER_COLUMNS) {
      nextRow[c] = getCellValue(parent, c)
      if (c === copyThroughColumn) break
    }
    // Clear columns to the right so it’s an actual child row to fill in.
    let clear = false
    for (const c of RISK_REGISTER_COLUMNS) {
      if (clear) nextRow[c] = ''
      if (c === copyThroughColumn) clear = true
    }
    const next = [...rows.slice(0, afterIndex + 1), nextRow, ...rows.slice(afterIndex + 1)]
    onChangeRows(next)
  }

  return (
    <Box sx={{ display: 'grid', gap: 1.5 }}>
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        {isEditable ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mr: 'auto' }}>
            <TextField
              label="Risk Indicator color"
              type="color"
              value={globalIndicatorColor}
              onChange={(e) => {
                const v = e.target.value
                const next = rows.map((row) => setCellValue(row, 'Risk Indicator', v))
                onChangeRows?.(next)
              }}
              size="small"
              variant="standard"
              InputLabelProps={{ shrink: true }}
              InputProps={{ disableUnderline: true }}
              sx={{ width: 160 }}
            />
          </Box>
        ) : null}
        {isEditable && canAddRow ? (
          <Button
            startIcon={<AddIcon />}
            variant="outlined"
            onClick={() => {
              const nextRow: RiskRegisterRow = Object.fromEntries(
                RISK_REGISTER_COLUMNS.map((c) => [c, '']),
              ) as RiskRegisterRow
              onChangeRows?.([...rows, nextRow])
            }}
          >
            Add row
          </Button>
        ) : null}
        <Button
          startIcon={<DownloadIcon />}
          variant="contained"
          onClick={async () => {
            try {
              await exportRiskRegisterToDocxUsingTemplate({
                rows,
                filename: downloadDocxName,
                context: { ...docxContext, riskIndicatorColor: globalIndicatorColor },
                title: docxTitle,
              })
            } catch {
              await exportRiskRegisterToDocx({
                title: docxTitle,
                rows,
                filename: downloadDocxName,
                columns: itTemplateColumns,
                context: docxContext,
              })
            }
          }}
        >
          Download Word
        </Button>
        <Button
          startIcon={<DownloadIcon />}
          variant="outlined"
          onClick={() => {
            const csv = toCsv(rows)
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = downloadName
            document.body.appendChild(a)
            a.click()
            a.remove()
            URL.revokeObjectURL(url)
          }}
        >
          Download CSV
        </Button>
      </Box>

      <TableContainer
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 2,
          overflow: 'auto',
          maxHeight: 'calc(100vh - 320px)',
          bgcolor: 'background.paper',
        }}
      >
        <Table
          size="small"
          stickyHeader
          sx={{
            '& td, & th': {
              borderRight: '1px solid',
              borderBottom: '1px solid',
              borderColor: 'divider',
              verticalAlign: 'top',
              fontFamily: '"Calibri", "Segoe UI", Arial, sans-serif',
              fontSize: 13,
              lineHeight: 1.35,
              py: 1,
              px: 1.25,
            },
            '& tr > *:last-child': { borderRight: 'none' },
          }}
        >
          <TableHead>
            <TableRow>
              {RISK_REGISTER_COLUMNS.map((c) => (
                <TableCell
                  key={c}
                  sx={{
                    whiteSpace: 'nowrap',
                    fontWeight: 800,
                    bgcolor: '#F2F2F2',
                    color: 'text.primary',
                  }}
                >
                  {c}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r, idx) => (
              <TableRow
                key={idx}
                hover
                sx={{
                  bgcolor: idx % 2 === 0 ? 'background.paper' : '#FBFBFB',
                }}
              >
                {RISK_REGISTER_COLUMNS.map((c) => (
                  <TableCell key={c} sx={{ minWidth: DATE_PICKER_COLUMNS.has(c) ? 160 : 190 }}>
                    {isEditable && (canEditCell ? canEditCell({ column: c, rowIndex: idx, row: r }) : true) ? (
                      DATE_PICKER_COLUMNS.has(c) ? (
                        <TextField
                          type="date"
                          value={formatStoredValueForDateInput(getCellValue(r, c))}
                          onChange={(e) => {
                            const v = e.target.value
                            const next = rows.map((row, i) => (i === idx ? setCellValue(row, c, v) : row))
                            onChangeRows?.(next)
                          }}
                          size="small"
                          fullWidth
                          variant="standard"
                          InputLabelProps={{ shrink: true }}
                          InputProps={{
                            disableUnderline: true,
                            sx: {
                              fontFamily: '"Calibri", "Segoe UI", Arial, sans-serif',
                              fontSize: 13,
                            },
                          }}
                          sx={{ '& .MuiInputBase-root': { py: 0.25 } }}
                        />
                      ) : COLOR_PICKER_COLUMNS.has(c) ? (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box
                            sx={{
                              width: 22,
                              height: 22,
                              borderRadius: 0.75,
                              border: '1px solid',
                              borderColor: 'divider',
                              bgcolor: getCellValue(r, c) || globalIndicatorColor,
                            }}
                          />
                          <TextField
                            value={getCellValue(r, c)}
                            size="small"
                            fullWidth
                            variant="standard"
                            disabled
                            InputProps={{
                              disableUnderline: true,
                              sx: {
                                fontFamily: '"Calibri", "Segoe UI", Arial, sans-serif',
                                fontSize: 13,
                              },
                            }}
                            sx={{ '& .MuiInputBase-root': { py: 0.25 } }}
                          />
                        </Box>
                      ) : (
                        <TextField
                          value={getCellValue(r, c)}
                          onChange={(e) => {
                            const next = rows.map((row, i) =>
                              i === idx ? setCellValue(row, c, e.target.value) : row,
                            )
                            onChangeRows?.(next)
                          }}
                          size="small"
                          multiline
                          minRows={1}
                          maxRows={6}
                          fullWidth
                          variant="standard"
                          InputProps={{
                            disableUnderline: true,
                            sx: {
                              fontFamily: '"Calibri", "Segoe UI", Arial, sans-serif',
                              fontSize: 13,
                              lineHeight: 1.35,
                            },
                            endAdornment:
                              c === 'Contributing Factor' ? (
                                <Tooltip title="Add another Contributing Factor under this Risk Description">
                                  <IconButton size="small" onClick={() => insertChildRow(idx, 'Risk Description')}>
                                    <CallSplitIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              ) : c === 'Risk Effect' ? (
                                <Tooltip title="Add another Risk Effect under this Contributing Factor">
                                  <IconButton size="small" onClick={() => insertChildRow(idx, 'Contributing Factor')}>
                                    <CallSplitIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              ) : null,
                          }}
                          sx={{
                            '& .MuiInputBase-root': { py: 0.25 },
                          }}
                        />
                      )
                    ) : (
                      getCellValue(r, c) || '\u2014'
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}

