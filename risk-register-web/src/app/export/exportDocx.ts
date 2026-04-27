import {
  AlignmentType,
  Document,
  PageOrientation,
  Packer,
  Paragraph,
  TableLayoutType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'
import { RISK_REGISTER_COLUMNS, type RiskRegisterRow } from '../types'

function sanitizeFilename(name: string) {
  return name.replaceAll(/[\\/:*?"<>|]/g, '-').trim()
}

function normalizeColumnKey(value: string) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9]/g, '')
}

function cellValue(row: RiskRegisterRow, column: string): string {
  const normalized = normalizeColumnKey(column)
  const legacyAlias = normalized === 'actionstaken' ? 'actions' : null
  const direct = String(row[column] ?? '').trim()
  if (direct) return direct
  if (legacyAlias) {
    const aliasDirect = String(row[legacyAlias] ?? '').trim()
    if (aliasDirect) return aliasDirect
  }
  for (const k of Object.keys(row)) {
    const nk = normalizeColumnKey(k)
    if (nk === normalized || (legacyAlias && nk === legacyAlias)) return String(row[k] ?? '').trim()
  }
  return ''
}

function formatDocDate(date = new Date()) {
  const d = String(date.getDate()).padStart(2, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const y = String(date.getFullYear())
  return `${d}/${m}/${y}`
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export async function exportRiskRegisterToDocx({
  title,
  rows,
  filename,
  columns,
  context,
}: {
  title: string
  rows: RiskRegisterRow[]
  filename: string
  columns?: readonly string[]
  context?: {
    unitName?: string
    registerStatus?: string
    preparedByName?: string
    preparedByRole?: string
    preparedBySrNumber?: string | null
  }
}) {
  const cols = columns ?? RISK_REGISTER_COLUMNS
  const headerRow = new TableRow({
    tableHeader: true,
    children: cols.map(
      (c) =>
        new TableCell({
          width: { size: 1, type: WidthType.AUTO },
          shading: { fill: 'DCE6F1', color: 'auto', type: 'clear' },
          children: [
            new Paragraph({
              spacing: { before: 40, after: 40 },
              children: [new TextRun({ text: c, bold: true, font: 'Calibri', size: 20 })],
            }),
          ],
        }),
    ),
  })

  const bodyRows = rows.map(
    (r) =>
      new TableRow({
        children: cols.map((c) => {
          const value = cellValue(r, c)
          const fill =
            c === 'Risk Indicator' && /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? value.trim().slice(1).toUpperCase() : null
          return new TableCell({
            width: { size: 1, type: WidthType.AUTO },
            shading: fill ? { fill, color: 'auto', type: 'clear' } : undefined,
            children: [
              new Paragraph({
                spacing: { before: 30, after: 30 },
                children: [new TextRun({ text: value || ' ', font: 'Calibri', size: 19 })],
              }),
            ],
          })
        }),
      }),
  )

  const table = new Table({
    layout: TableLayoutType.AUTOFIT,
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows],
  })

  const status = context?.registerStatus
    ? context.registerStatus.charAt(0).toUpperCase() + context.registerStatus.slice(1)
    : ''
  const preparedBy = [context?.preparedByName, context?.preparedByRole].filter(Boolean).join(' - ')
  const srNumber = (context?.preparedBySrNumber ?? '').trim()
  const srDisplay = srNumber ? ` (${srNumber})` : ''
  const unitName = context?.unitName ?? title.replace(/\s+[-\u2014]\s+Risk Register$/i, '')

  const doc = new Document({
    sections: [
      {
        properties: {
          page: { size: { orientation: PageOrientation.LANDSCAPE } },
        },
        children: [
          new Paragraph({
            spacing: { before: 0, after: 120 },
            children: [new TextRun({ text: title, bold: true, font: 'Calibri', size: 28 })],
            alignment: AlignmentType.CENTER,
          }),
          new Paragraph({
            spacing: { before: 0, after: 100 },
            children: [
              new TextRun({ text: 'Risk Register - IT', bold: true, font: 'Calibri', size: 22 }),
            ],
            alignment: AlignmentType.CENTER,
          }),
          new Paragraph({
            spacing: { before: 0, after: 60 },
            children: [
              new TextRun({ text: 'Area / Unit: ', bold: true, font: 'Calibri', size: 20 }),
              new TextRun({ text: unitName, font: 'Calibri', size: 20 }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 60 },
            children: [
              new TextRun({ text: 'Status: ', bold: true, font: 'Calibri', size: 20 }),
              new TextRun({ text: status || 'N/A', font: 'Calibri', size: 20 }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 60 },
            children: [
              new TextRun({ text: 'Prepared / Responsible User: ', bold: true, font: 'Calibri', size: 20 }),
              new TextRun({ text: preparedBy ? `${preparedBy}${srDisplay}` : 'N/A', font: 'Calibri', size: 20 }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 120 },
            children: [
              new TextRun({ text: 'Generated Date: ', bold: true, font: 'Calibri', size: 20 }),
              new TextRun({ text: formatDocDate(), font: 'Calibri', size: 20 }),
            ],
          }),
          new Paragraph({}),
          table,
        ],
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  downloadBlob(blob, sanitizeFilename(filename))
}

