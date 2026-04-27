import JSZip from 'jszip'
import { RISK_REGISTER_COLUMNS, type RiskRegisterRow } from '../types'

/** Map Word template header labels to canonical row keys (spacing / case variants). */
function normalizeTemplateColumnName(header: string): string {
  const trimmed = header.replace(/\s+/g, ' ').trim()
  if (!trimmed) return ''
  const compact = (s: string) => s.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9]/g, '')
  const h = compact(trimmed)
  // Normalize optional "(s)" markers commonly used in the IT template headers.
  const simplified = trimmed.replace(/\(s\)/gi, 's')
  for (const col of RISK_REGISTER_COLUMNS) {
    if (compact(col) === h) return col
  }
  for (const col of RISK_REGISTER_COLUMNS) {
    if (trimmed.toLowerCase() === col.toLowerCase()) return col
  }
  // Common template variants that do not match compact() (e.g. extra words, slashes).
  if (/(^|\s)(target|planned|due)\s+date(\s|$)/i.test(simplified) && !/action/i.test(simplified))
    return 'Target Date'
  if (/(^|\s)action\s+date(\s|$)/i.test(simplified)) return 'Action Date'
  if (/(^|\s)actions?\s+required(\s|$)/i.test(simplified)) return 'Actions Required'
  if (/(^|\s)actions?\s+taken(\s|$)/i.test(simplified)) return 'Actions Taken'
  if (/(^|\s)actions?(\s|$)/i.test(simplified)) return 'Actions Taken'
  if (h === 'date' && !/action/i.test(simplified)) return 'Target Date'
  return trimmed
}

/** Resolve cell value; keys must match RISK_REGISTER_COLUMNS but Word / imports may differ in case. */
function valueForRow(row: RiskRegisterRow, columnName: string): string {
  const direct = String(row?.[columnName] ?? '').trim()
  if (columnName === 'Actions Taken') {
    const actionDateDirect = String(row?.['Action Date'] ?? '').trim()
    if (direct && actionDateDirect) return `${direct} (${actionDateDirect})`
    if (direct) return direct
    if (actionDateDirect) return actionDateDirect
  }
  if (direct) return direct
  const compact = (s: string) => s.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9]/g, '')
  const normalized = compact(columnName)
  if (normalized === 'actionstaken') {
    const alias = String(row?.Actions ?? '').trim()
    if (alias) return alias
  }
  for (const k of Object.keys(row)) {
    const ck = compact(k)
    if (ck === normalized || (normalized === 'actionstaken' && ck === 'actions')) {
      return String(row[k] ?? '').trim()
    }
  }
  if (columnName === 'Actions Taken') {
    const taken = String(row?.['Actions Taken'] ?? row?.Actions ?? '').trim()
    const actionDate = String(row?.['Action Date'] ?? '').trim()
    if (taken && actionDate) return `${taken} (${actionDate})`
    if (taken) return taken
    if (actionDate) return actionDate
  }
  return ''
}

function sanitizeFilename(name: string) {
  return name.replaceAll(/[\\/:*?"<>|]/g, '-').trim()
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

function randomBytes(len: number) {
  const arr = new Uint8Array(len)
  crypto.getRandomValues(arr)
  return arr
}

function toBase64(bytes: Uint8Array) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

function encodeUtf16Le(str: string) {
  const out = new Uint8Array(str.length * 2)
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i)
    out[i * 2] = code & 0xff
    out[i * 2 + 1] = (code >> 8) & 0xff
  }
  return out
}

function int32Le(n: number) {
  const b = new Uint8Array(4)
  b[0] = n & 0xff
  b[1] = (n >>> 8) & 0xff
  b[2] = (n >>> 16) & 0xff
  b[3] = (n >>> 24) & 0xff
  return b
}

async function sha1(data: Uint8Array) {
  const copy = new Uint8Array(data)
  const digest = await crypto.subtle.digest('SHA-1', copy as unknown as BufferSource)
  return new Uint8Array(digest)
}

async function wordProtectionHashSha1({
  password,
  salt,
  spinCount,
}: {
  password: string
  salt: Uint8Array
  spinCount: number
}) {
  // Word documentProtection hashing (SHA-1):
  // H0 = SHA1(salt + utf16le(password))
  // Hi+1 = SHA1(Hi + int32le(i))
  let h = await sha1(new Uint8Array([...salt, ...encodeUtf16Le(password)]))
  for (let i = 0; i < spinCount; i++) {
    const nextInput = new Uint8Array([...h, ...int32Le(i)])
    h = await sha1(nextInput)
  }
  return h
}

function findFirstByLocalName(root: Element, localName: string): Element | null {
  if (root.localName === localName) return root
  const stack: Element[] = [root]
  while (stack.length) {
    const el = stack.pop()!
    for (const child of Array.from(el.children)) {
      if (child.localName === localName) return child
      stack.push(child)
    }
  }
  return null
}

function findAllByLocalName(root: Element, localName: string): Element[] {
  const out: Element[] = []
  const stack: Element[] = [root]
  while (stack.length) {
    const el = stack.pop()!
    for (const child of Array.from(el.children)) {
      if (child.localName === localName) out.push(child)
      stack.push(child)
    }
  }
  return out
}

function splitIntoBulletItems(raw: string): string[] {
  const value = (raw ?? '').toString()
  const trimmed = value.trim()
  if (!trimmed) return []

  // If user pasted a newline-separated list, prefer that.
  const normalized = trimmed.replaceAll('\r\n', '\n').replaceAll('\r', '\n')
  let parts: string[]
  if (normalized.includes('\n')) {
    parts = normalized.split('\n')
  } else if (normalized.includes('•')) {
    // Optional support for "• item" style on a single line.
    parts = normalized.split(/•+/g)
  } else {
    parts = [normalized]
  }

  // Remove common bullet prefixes and trim.
  return parts
    .map((p) => p.trim())
    .map((p) => p.replace(/^\s*(?:[-*•]|\d+[\.\)])\s*/g, ''))
    .filter(Boolean)
}

/**
 * Replace all cell paragraphs with a single plain paragraph (no numbering / bullets).
 * Multiple logical lines use <w:br/> so list-like content stays readable without list styling.
 * Removes every child except `tcPr` (including `sdt`, nested `tbl`, etc.) so new text is visible.
 */
function consolidateCellToPlain(tc: Element, lines: string[]) {
  const doc = tc.ownerDocument
  if (!doc) return
  const wNs = getWordNamespace(tc)

  for (const child of Array.from(tc.children)) {
    if (child.localName !== 'tcPr') tc.removeChild(child)
  }

  const normalized = lines.length ? lines : ['']
  const p = doc.createElementNS(wNs, 'w:p')
  for (let i = 0; i < normalized.length; i++) {
    if (i > 0) {
      const br = doc.createElementNS(wNs, 'w:br')
      p.appendChild(br)
    }
    const r = doc.createElementNS(wNs, 'w:r')
    const t = doc.createElementNS(wNs, 'w:t')
    const line = (normalized[i] ?? '').toString()
    const flat = line.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n/g, ' ')
    if (flat.startsWith(' ') || flat.endsWith(' ') || flat.includes('  ')) {
      t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
    }
    t.textContent = flat.length ? flat : ' '
    r.appendChild(t)
    p.appendChild(r)
  }

  tc.appendChild(p)
}

function setCellText(tc: Element, value: string) {
  const raw = (value ?? '').toString()
  const items = splitIntoBulletItems(raw)
  const lines =
    items.length > 0
      ? items
      : (() => {
          const t = raw.trim()
          return t ? [raw] : ['']
        })()
  consolidateCellToPlain(tc, lines)
}

function compactAlnum(s: string) {
  return (s ?? '').toString().toLowerCase().replace(/[^a-z0-9]/g, '')
}

function cloneRow(tr: Element) {
  return tr.cloneNode(true) as Element
}

function getWordNamespace(el: Element) {
  return (
    el.lookupNamespaceURI('w') ||
    el.ownerDocument.documentElement.getAttribute('xmlns:w') ||
    'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
  )
}

function ensureTcPr(tc: Element): Element {
  const doc = tc.ownerDocument
  const wNs = getWordNamespace(tc)
  let tcPr = Array.from(tc.children).find((c) => c.localName === 'tcPr') as Element | undefined
  if (!tcPr) {
    tcPr = doc.createElementNS(wNs, 'w:tcPr')
    tc.insertBefore(tcPr, tc.firstChild)
  }
  return tcPr
}

function setCellShadingFill(tc: Element, fill: string | null) {
  const tcPr = ensureTcPr(tc)
  // Remove any existing shading (including theme-driven shading) and recreate it cleanly.
  for (const child of Array.from(tcPr.children)) {
    if (child.localName === 'shd') tcPr.removeChild(child)
  }
  if (!fill) {
    return
  }
  const normalized = fill.trim().replace(/^#/, '').toUpperCase()
  if (!/^[0-9A-F]{6}$/.test(normalized)) return
  const wNs = getWordNamespace(tc)
  const shd = tc.ownerDocument.createElementNS(wNs, 'w:shd')
  shd.setAttributeNS(wNs, 'w:val', 'clear')
  shd.setAttributeNS(wNs, 'w:color', 'auto')
  shd.setAttributeNS(wNs, 'w:fill', normalized)
  tcPr.appendChild(shd)
}

function getCellText(tc: Element) {
  const tNodes = findAllByLocalName(tc, 't')
  return tNodes
    .map((t) => (t.textContent ?? '').toString())
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function getGridSpan(tc: Element) {
  const gs = findFirstByLocalName(tc, 'gridSpan')
  if (!gs) return 1
  for (const attr of Array.from(gs.attributes)) {
    if (attr.localName === 'val') {
      const n = Number(attr.value)
      return Number.isFinite(n) && n > 0 ? n : 1
    }
  }
  return 1
}

function setVMergeRestart(tc: Element, restart: boolean) {
  const vMerge = findFirstByLocalName(tc, 'vMerge')
  if (!vMerge) return
  const wNs = getWordNamespace(tc)

  // Continuation rows use `<w:vMerge/>` (no w:val). Restart rows use `<w:vMerge w:val="restart"/>`.
  for (const attr of Array.from(vMerge.attributes)) {
    if (attr.localName === 'val') vMerge.removeAttribute(attr.name)
  }
  if (restart) {
    vMerge.setAttributeNS(wNs, 'w:val', 'restart')
  }
}

function clearVMerge(tc: Element) {
  const vMerges = findAllByLocalName(tc, 'vMerge')
  for (const vm of vMerges) {
    const parent = vm.parentNode
    if (parent) parent.removeChild(vm)
  }
}

function vMergeHasRestart(vm: Element): boolean {
  // In Word XML, vertical merges use <w:vMerge w:val="restart"/> for the first (visible) row,
  // and <w:vMerge/> (or without w:val) for continuation rows.
  // We detect restart by looking for an attribute whose localName is "val" and value is "restart".
  for (const attr of Array.from(vm.attributes)) {
    if (attr.localName === 'val' && attr.value === 'restart') return true
  }
  return false
}

function rowHasVMergeRestart(tr: Element): boolean {
  const tcs = Array.from(tr.children).filter((c) => c.localName === 'tc') as Element[]
  for (const tc of tcs) {
    const vMerges = findAllByLocalName(tc, 'vMerge')
    if (vMerges.some(vMergeHasRestart)) return true
  }
  return false
}

function normalizeWhitespace(s: string) {
  return (s ?? '').toString().replace(/\s+/g, ' ').trim()
}

function paragraphStartsWithLabel(paragraph: Element, label: string) {
  const compact = (s: string) => normalizeWhitespace(s).toLowerCase().replace(/[^a-z0-9]/g, '')
  const labelCompact = compact(label)
  const tNodes = findAllByLocalName(paragraph, 't')
  const pText = normalizeWhitespace(
    tNodes
      .map((t) => (t.textContent ?? '').toString())
      .join(' ')
      .replace(/\s+/g, ' '),
  )
  return compact(pText).startsWith(labelCompact)
}

function setParagraphToSingleBoldRun(paragraph: Element, text: string) {
  const doc = paragraph.ownerDocument
  if (!doc) return
  const wNs = getWordNamespace(paragraph)

  // Preserve paragraph properties (`w:pPr`) like frames/positioning.
  for (const child of Array.from(paragraph.children)) {
    if (child.localName !== 'pPr') paragraph.removeChild(child)
  }

  const r = doc.createElementNS(wNs, 'w:r')
  const rPr = doc.createElementNS(wNs, 'w:rPr')
  const rFonts = doc.createElementNS(wNs, 'w:rFonts')
  rFonts.setAttributeNS(wNs, 'w:ascii', 'Arial')
  rFonts.setAttributeNS(wNs, 'w:hAnsi', 'Arial')
  rFonts.setAttributeNS(wNs, 'w:cs', 'Arial')
  const b = doc.createElementNS(wNs, 'w:b')
  rPr.appendChild(rFonts)
  rPr.appendChild(b)
  r.appendChild(rPr)

  const t = doc.createElementNS(wNs, 'w:t')
  const out = (text ?? '').toString()
  if (out.startsWith(' ') || out.endsWith(' ') || out.includes('  ')) {
    t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
  }
  t.textContent = out.length ? out : ' '
  r.appendChild(t)
  paragraph.appendChild(r)
}

async function applyReadOnlyProtection(zip: JSZip) {
  const settingsPath = 'word/settings.xml'
  const settingsFile = zip.file(settingsPath)
  if (!settingsFile) {
    // If the template has no settings.xml, we skip (most templates will have it).
    return
  }

  const settingsXmlString = await settingsFile.async('string')
  const parser = new DOMParser()
  const settingsXml = parser.parseFromString(settingsXmlString, 'application/xml')
  const root = settingsXml.documentElement

  const wNs =
    root.getAttribute('xmlns:w') ||
    root.lookupNamespaceURI('w') ||
    'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

  // Remove existing documentProtection if present (avoid duplicates).
  const existing = Array.from(root.children).find((c) => c.localName === 'documentProtection')
  if (existing) root.removeChild(existing)

  // Generate an internal password so the document is enforced read-only.
  const password = toBase64(randomBytes(12))
  const salt = randomBytes(16)
  const spinCount = 100000
  const hash = await wordProtectionHashSha1({ password, salt, spinCount })

  const prot = settingsXml.createElementNS(wNs, 'w:documentProtection')
  prot.setAttributeNS(wNs, 'w:edit', 'readOnly')
  prot.setAttributeNS(wNs, 'w:enforcement', '1')

  // Crypto attributes (SHA-1) commonly accepted by Word.
  prot.setAttributeNS(wNs, 'w:cryptProviderType', 'rsaFull')
  prot.setAttributeNS(wNs, 'w:cryptAlgorithmClass', 'hash')
  prot.setAttributeNS(wNs, 'w:cryptAlgorithmType', 'typeAny')
  prot.setAttributeNS(wNs, 'w:cryptAlgorithmSid', '4')
  prot.setAttributeNS(wNs, 'w:cryptSpinCount', String(spinCount))
  prot.setAttributeNS(wNs, 'w:hash', toBase64(hash))
  prot.setAttributeNS(wNs, 'w:salt', toBase64(salt))

  root.appendChild(prot)

  const serializer = new XMLSerializer()
  zip.file(settingsPath, serializer.serializeToString(settingsXml))
}

export async function exportRiskRegisterToDocxUsingTemplate({
  templateUrl = '/templates/risk-register-it.docx',
  rows,
  filename,
  context,
  title,
}: {
  templateUrl?: string
  rows: RiskRegisterRow[]
  filename: string
  context?: {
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
    riskIndicatorColor?: string
  }
  title?: string
}) {
  const res = await fetch(templateUrl, { cache: 'no-store' })
  if (!res.ok) throw new Error(`Template fetch failed: ${res.status}`)
  const templateBuf = await res.arrayBuffer()

  const zip = await JSZip.loadAsync(templateBuf)
  const docXmlPath = 'word/document.xml'
  const docXmlFile = zip.file(docXmlPath)
  if (!docXmlFile) throw new Error('Template missing word/document.xml')

  const xmlString = await docXmlFile.async('string')
  const parser = new DOMParser()
  const xml = parser.parseFromString(xmlString, 'application/xml')

  const docEl = xml.documentElement
  const tbl = findFirstByLocalName(docEl, 'tbl')
  if (!tbl) throw new Error('No table found in template')

  // Update the bold header fields above the table from the actual register context.
  {
    const unitName = (context?.unitName ?? '').trim() || 'N/A'
    const subUnitName = (context?.subUnitName ?? '').trim() || 'N/A'
    const programme = (context?.programme ?? '').trim() || 'N/A'
    const subProgramme = (context?.subProgramme ?? '').trim() || 'N/A'

    const preparedBy = [context?.preparedByName, context?.preparedByRole].filter(Boolean).join(' - ')
    const srNumber = (context?.preparedBySrNumber ?? '').trim()
    const srDisplay = srNumber ? ` (${srNumber})` : ''
    const responsible = ((context?.responsibleRiskOwner ?? '').trim() || preparedBy) + (preparedBy ? srDisplay : '')
    const accountable = (context?.accountableRiskOwner ?? '').trim() || 'N/A'
    const ultimate = (context?.ultimateRiskOwner ?? '').trim() || 'N/A'

    const body = findFirstByLocalName(docEl, 'body')
    const candidates = body ? findAllByLocalName(body, 'p') : findAllByLocalName(docEl, 'p')
    // Only touch paragraphs before the first table to avoid accidental replacements.
    const stopAt = body ? Array.from(body.children).findIndex((c) => c.localName === 'tbl') : -1
    const paras =
      stopAt >= 0 && body
        ? (Array.from(body.children).slice(0, stopAt).filter((c) => c.localName === 'p') as Element[])
        : candidates

    for (const p of paras) {
      if (paragraphStartsWithLabel(p, 'UNIT:')) setParagraphToSingleBoldRun(p, `UNIT: ${unitName}`)
      if (paragraphStartsWithLabel(p, 'SUB UNIT:')) setParagraphToSingleBoldRun(p, `SUB UNIT: ${subUnitName}`)
      if (paragraphStartsWithLabel(p, 'RESPONSIBLE RISK OWNER:'))
        setParagraphToSingleBoldRun(p, `RESPONSIBLE RISK OWNER: ${responsible || 'N/A'}`)
      if (paragraphStartsWithLabel(p, 'ACCOUNTABLE RISK OWNER:'))
        setParagraphToSingleBoldRun(p, `ACCOUNTABLE RISK OWNER: ${accountable}`)
      if (paragraphStartsWithLabel(p, 'ULTIMATE RISK OWNER:'))
        setParagraphToSingleBoldRun(p, `ULTIMATE RISK OWNER: ${ultimate}`)
    }

    // Overwrite the first paragraph completely (template concatenates many runs).
    if (title && paras[0]) {
      setParagraphToSingleBoldRun(
        paras[0],
        `${title} — RISK REGISTER - PROGRAMME ${programme}: SUB PROGRAMME ${subProgramme}.`,
      )
    }
  }

  const allTr = Array.from(tbl.children).filter((c) => c.localName === 'tr')
  if (allTr.length < 2) throw new Error('Template table must have header + at least one data row')

  const rowNonEmptyCellCount = (tr: Element) =>
    (Array.from(tr.children).filter((c) => c.localName === 'tc') as Element[]).filter(
      (tc) => getCellText(tc).trim().length > 0,
    ).length

  // Some templates use multiple rows with vertical merges (`w:vMerge`) to render a "row".
  // Continuation rows (no `w:val="restart"`) can be effectively invisible. We must pick a
  // prototype row whose cells start the vertical merge so inserted text will render.
  const prototypeIdxCandidate = allTr.findIndex(
    (tr, idx) => idx > 0 && rowHasVMergeRestart(tr as Element) && rowNonEmptyCellCount(tr as Element) >= 3,
  )
  const prototypeIdx = prototypeIdxCandidate >= 0 ? prototypeIdxCandidate : 1
  const prototypeTr = allTr[prototypeIdx]

  // Template-driven column mapping:
  // - The IT template has 13 logical columns, but the underlying grid has 14 columns
  //   because "Action Plan" spans 2 grid columns.
  const tblGrid = findFirstByLocalName(tbl, 'tblGrid')
  const gridCols = tblGrid ? Array.from(tblGrid.children).filter((c) => c.localName === 'gridCol') : []
  const gridColCount = gridCols.length

  // Build mapping from table grid positions -> template column name.
  // Merge labels across all header rows before the prototype row, so multi-level
  // headers (e.g. "Action Plan" with child action columns) map correctly.
  const gridPosToColumnName: string[] = new Array(gridColCount).fill('')
  {
    const headerRows = allTr.slice(0, prototypeIdx)
    for (const hr of headerRows) {
      const hrCells = Array.from(hr.children).filter((c) => c.localName === 'tc') as Element[]
      let gridPos = 0
      for (const headerCell of hrCells) {
        const colName = normalizeTemplateColumnName(getCellText(headerCell))
        const span = gridColCount ? getGridSpan(headerCell) : 1
        for (let p = 0; p < span; p++) {
          if (gridPos + p < gridPosToColumnName.length && colName) gridPosToColumnName[gridPos + p] = colName
        }
        gridPos += span
      }
    }
  }

  const templateColumns: string[] = gridPosToColumnName
    .map((name) => normalizeTemplateColumnName(name))
    .filter(Boolean)
    .filter((name, idx, arr) => arr.indexOf(name) === idx)
  if (templateColumns.length === 0) throw new Error('Template header columns not found')

  const baseTcs = Array.from(prototypeTr.children).filter((c) => c.localName === 'tc') as Element[]

  type BaseTcMapping = {
    tcIndex: number
    gridPos: number
    columnName: string
    columnIndex: number
    isPrimary: boolean
    isMerge: boolean
  }

  // Determine which grid positions are "primary" for multi-grid-span columns like Action Plan.
  const primaryGridPosByColumnName = new Map<string, number>()
  {
    let gridPos = 0
    for (let tcIndex = 0; tcIndex < baseTcs.length; tcIndex++) {
      const tc = baseTcs[tcIndex]
      const span = gridColCount ? getGridSpan(tc) : 1
      const colName = gridColCount
        ? normalizeTemplateColumnName(gridPosToColumnName[gridPos] || getCellText(tc))
        : templateColumns[tcIndex] || normalizeTemplateColumnName(getCellText(tc))
      if (!primaryGridPosByColumnName.has(colName)) {
        primaryGridPosByColumnName.set(colName, gridPos)
      }
      gridPos += span
    }
  }

  const baseMappings: BaseTcMapping[] = []
  {
    let gridPos = 0
    for (let tcIndex = 0; tcIndex < baseTcs.length; tcIndex++) {
      const tc = baseTcs[tcIndex]
      const span = gridColCount ? getGridSpan(tc) : 1
      const colName = gridColCount
        ? normalizeTemplateColumnName(gridPosToColumnName[gridPos] || getCellText(tc))
        : templateColumns[tcIndex] || normalizeTemplateColumnName(getCellText(tc))

      const colIdx = templateColumns.indexOf(colName)
      const isMerge = findFirstByLocalName(tc, 'vMerge') !== null
      baseMappings.push({
        tcIndex,
        gridPos,
        columnName: colName,
        columnIndex: colIdx,
        isPrimary: primaryGridPosByColumnName.get(colName) === gridPos,
        isMerge,
      })
      gridPos += span
    }
  }

  const mergeColumnIndices = new Set<number>()
  for (const m of baseMappings) {
    if (m.isMerge && m.columnIndex >= 0) mergeColumnIndices.add(m.columnIndex)
  }
  const mergeColumnsOrdered = templateColumns
    .map((_, idx) => idx)
    .filter((idx) => mergeColumnIndices.has(idx))
  const hierarchyMergeColumns = new Set(['Objective', 'Risk Title', 'Risk Description', 'Contributing Factor'])
  const hierarchyIndentTwipsByName = new Map<string, number>([
    ['Objective', 0],
    ['Risk Title', 240],
    ['Risk Description', 480],
    ['Contributing Factor', 720],
  ])

  const ensureRowCount = Math.max(rows.length, 1)

  function valueFor(row: RiskRegisterRow, columnName: string) {
    return valueForRow(row, columnName)
  }

  function valueForMappedCell(row: RiskRegisterRow, mapped: BaseTcMapping) {
    const primary = mapped.columnName ? valueFor(row, mapped.columnName) : ''
    if (primary) return primary
    // Fallback by positional mapping to canonical register columns.
    const canonicalByIndex: string[] = [
      'Objective',
      'Risk Title',
      'Risk Description',
      'Contributing Factor',
      'Risk Effect',
      'Existing Control',
      'Risk Likelihood',
      'Risk Impact',
      'Risk Rating',
      'Risk Indicator',
      'Risk Response Strategy',
      'Target Date',
      'Actions Required',
      'Actions Taken',
    ]
    const fallbackColumn = canonicalByIndex[mapped.columnIndex] ?? ''
    return fallbackColumn ? valueFor(row, fallbackColumn) : ''
  }

  function shouldRestart(rowIdx: number, columnIndex: number) {
    if (columnIndex < 0 || columnIndex >= templateColumns.length) return true
    if (rowIdx === 0) return true
    const cur = rows[rowIdx] ?? ({} as RiskRegisterRow)
    const prev = rows[rowIdx - 1] ?? ({} as RiskRegisterRow)

    // Nested vertical merges: if any parent column (to the left) changes,
    // then this level must restart even if its own value matches.
    for (let p = 0; p < columnIndex; p++) {
      const colName = templateColumns[p]
      if (valueFor(cur, colName) !== valueFor(prev, colName)) return true
    }
    const myCol = templateColumns[columnIndex]
    return valueFor(cur, myCol) !== valueFor(prev, myCol)
  }

  // Create replacement rows (deepest level = one row per `rows[]` entry).
  const nextRows = Array.from({ length: ensureRowCount }, () => cloneRow(prototypeTr))

  // Preserve all header rows and replace only data/prototype rows.
  for (let i = allTr.length - 1; i >= prototypeIdx; i--) {
    tbl.removeChild(allTr[i])
  }

  for (let rIdx = 0; rIdx < nextRows.length; rIdx++) {
    const tr = nextRows[rIdx]
    const rowData = rows[rIdx] ?? ({} as RiskRegisterRow)

    const tcs = Array.from(tr.children).filter((c) => c.localName === 'tc') as Element[]

    for (const m of baseMappings) {
      const tc = tcs[m.tcIndex]
      if (!tc) continue

      if (m.isMerge) {
        const isHierarchyMergeColumn =
          m.columnIndex >= 0 && hierarchyMergeColumns.has(templateColumns[m.columnIndex] ?? '')
        if (!isHierarchyMergeColumn) {
          // For non-hierarchy columns, remove vertical merge so each row shows its own value.
          clearVMerge(tc)
          const txt = valueForMappedCell(rowData, m)
          setCellText(tc, txt)
          continue
        }
        const restart = mergeColumnsOrdered.includes(m.columnIndex) ? shouldRestart(rIdx, m.columnIndex) : true
        setVMergeRestart(tc, restart)
        const colName = templateColumns[m.columnIndex] ?? ''
        const txt = restart ? valueForMappedCell(rowData, m) : ''
        setCellText(tc, txt)
        const indent = hierarchyIndentTwipsByName.get(colName) ?? 0
        if (indent > 0 && txt.trim()) {
          const wNs = getWordNamespace(tc)
          const p = findFirstByLocalName(tc, 'p')
          if (p) {
            let pPr = Array.from(p.children).find((c) => c.localName === 'pPr') as Element | undefined
            if (!pPr) {
              pPr = tc.ownerDocument.createElementNS(wNs, 'w:pPr')
              p.insertBefore(pPr, p.firstChild)
            }
            let ind = Array.from(pPr.children).find((c) => c.localName === 'ind') as Element | undefined
            if (!ind) {
              ind = tc.ownerDocument.createElementNS(wNs, 'w:ind')
              pPr.appendChild(ind)
            }
            ind.setAttributeNS(wNs, 'w:left', String(indent))
          }
        }
      } else {
        // Fill any mapped non-merged cell; template styling controls visible layout.
        const txt = valueForMappedCell(rowData, m)
        setCellText(tc, txt)
      }

      // "Color" column: paint the whole cell background when a hex color is provided.
      // This matches the IT template behavior where the Risk Indicator column is fully filled.
      const isIndicatorColumn =
        compactAlnum(m.columnName) === compactAlnum('Risk Indicator') ||
        (m.columnIndex >= 0 && compactAlnum(templateColumns[m.columnIndex] ?? '') === compactAlnum('Risk Indicator'))
      if (isIndicatorColumn) {
        const raw = (context?.riskIndicatorColor ?? valueForMappedCell(rowData, m)).trim()
        const fill = raw
        setCellShadingFill(tc, fill ? fill : null)
        // Don’t print the hex value in the cell; the shade is the indicator.
        setCellText(tc, ' ')
      }
    }
    tbl.appendChild(tr)
  }

  const serializer = new XMLSerializer()
  const nextXmlString = serializer.serializeToString(xml)
  zip.file(docXmlPath, nextXmlString)

  await applyReadOnlyProtection(zip)

  const outBlob = await zip.generateAsync({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
  downloadBlob(outBlob, sanitizeFilename(filename))
}

