// Broadcast audiences: shapes shared by the wizard, the Messenger form and
// the server. Client-safe and pure (CSV parsing, origin filter validation).

import { storePhone } from '@/lib/commerce/phone'

/** Most rows one CSV audience may have (same cap the server enforces). */
export const CSV_MAX_ROWS = 50_000
/** Biggest CSV file the wizard reads. */
export const CSV_MAX_BYTES = 10 * 1024 * 1024

export type AudienceType = 'all' | 'tags' | 'custom_field' | 'csv' | 'origin'
export type CustomFieldOperator = 'is' | 'is_not' | 'contains'

/** One CSV row: phone in international format (+51…), optional name and the other columns. */
export interface CsvRecipient {
  phone: string
  name?: string
  /** Extra columns (header → value), usable as template variables. */
  fields?: Record<string, string>
}

// ------------------------------------------------------------------
// Origin filter ("Origen")
// ------------------------------------------------------------------
export const ORIGIN_FILTER_SOURCES = ['ad', 'post', 'link', 'organic'] as const
export type OriginFilterSource = (typeof ORIGIN_FILTER_SOURCES)[number]

/**
 * Contacts by where they came from. `id`: an ad (its Meta id, or its
 * headline when Meta sent none) or a campaign link id; empty = any.
 * `touch`: their first arrival (default) or any arrival. Organic = never
 * arrived from an ad, a post or a link.
 */
export interface OriginFilter {
  source: OriginFilterSource
  id?: string | null
  touch?: 'first' | 'any'
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Validated origin filter, or null when the input isn't one. */
export function parseOriginFilter(raw: unknown): OriginFilter | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (!ORIGIN_FILTER_SOURCES.includes(o.source as OriginFilterSource)) return null
  const source = o.source as OriginFilterSource
  const touch = o.touch === 'any' ? 'any' : 'first'
  let id: string | null = typeof o.id === 'string' && o.id.trim() ? o.id.trim().slice(0, 300) : null
  if (source === 'organic' || source === 'post') id = null
  if (source === 'link' && id && !UUID_RE.test(id)) return null
  return { source, id, touch }
}

export interface AudienceConfig {
  type: AudienceType
  tagIds?: string[]
  customField?: { fieldId: string; operator: CustomFieldOperator; value: string }
  csvContacts?: CsvRecipient[]
  /** Extra CSV columns, in file order (only for type 'csv'). */
  csvColumns?: string[]
  origin?: OriginFilter
  /** Contacts carrying any of these tags are subtracted from the result. */
  excludeTagIds?: string[]
}

/** True when the audience is complete enough to count / send. */
export function audienceReady(a: AudienceConfig): boolean {
  switch (a.type) {
    case 'all':
      return true
    case 'tags':
      return !!a.tagIds?.length
    case 'custom_field':
      return !!a.customField?.fieldId && !!a.customField.value
    case 'csv':
      return !!a.csvContacts?.length
    case 'origin':
      return !!a.origin
  }
}

/** What the server needs to resolve the audience (the CSV columns ride along per row). */
export function audiencePayload(a: AudienceConfig) {
  return {
    type: a.type,
    tagIds: a.tagIds,
    customField: a.customField,
    csvContacts: a.type === 'csv' ? a.csvContacts?.map((r) => ({ phone: r.phone, name: r.name })) : undefined,
    origin: a.type === 'origin' ? a.origin : undefined,
    excludeTagIds: a.excludeTagIds,
  }
}

// ------------------------------------------------------------------
// CSV
// ------------------------------------------------------------------
/** Splits CSV text into rows of cells (quotes, "" escapes, , ; or tab, CRLF). */
export function parseCsvText(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const firstLine = src.split(/\r?\n/, 1)[0] ?? ''
  const count = (ch: string) => firstLine.split(ch).length - 1
  const delim = [',', ';', '\t'].reduce((best, ch) => (count(ch) > count(best) ? ch : best), ',')

  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += ch
    } else if (ch === '"' && cell.trim() === '') {
      quoted = true
      cell = ''
    } else if (ch === delim) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ''))
}

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const PHONE_HEADERS = new Set(['phone', 'phone number', 'telefono', 'tel', 'celular', 'cel', 'movil', 'mobile', 'whatsapp', 'numero', 'number', 'nro', 'numero de telefono', 'numero de celular', 'numero whatsapp'])
const NAME_HEADERS = new Set(['name', 'nombre', 'nombres', 'full name', 'nombre completo', 'cliente', 'contacto', 'contact'])

export type CsvInvalidReason = 'missing_phone' | 'invalid_phone'

export interface CsvAudienceResult {
  /** Valid, deduplicated rows in file order. */
  rows: CsvRecipient[]
  invalid: { line: number; value: string; reason: CsvInvalidReason }[]
  /** Rows dropped because their phone was already in the list. */
  duplicates: number
  /** Extra columns (besides phone and name), usable as template variables. */
  columns: string[]
  /** Data rows read (without the header). */
  total: number
  error?: 'empty' | 'too_many'
}

/**
 * CSV (or pasted text) → broadcast recipients. A header row is used when it
 * names a phone column (teléfono, celular, whatsapp, phone…); otherwise the
 * first column is the phone and the second the name. Phones without country
 * code get `country`'s (Peru: 987654321 → +51987654321).
 */
export function buildCsvAudience(text: string, opts: { country?: string; maxRows?: number } = {}): CsvAudienceResult {
  const max = opts.maxRows ?? CSV_MAX_ROWS
  const table = parseCsvText(text)
  const empty: CsvAudienceResult = { rows: [], invalid: [], duplicates: 0, columns: [], total: 0 }
  if (!table.length) return { ...empty, error: 'empty' }

  const head = table[0].map(fold)
  const phoneCol = head.findIndex((h) => PHONE_HEADERS.has(h))
  const hasHeader = phoneCol >= 0
  const pCol = hasHeader ? phoneCol : 0
  const nCol = hasHeader ? head.findIndex((h) => NAME_HEADERS.has(h)) : 1
  const width = Math.max(...table.map((r) => r.length))
  const columns: { index: number; key: string }[] = []
  const used = new Set<string>()
  for (let i = 0; i < width; i++) {
    if (i === pCol || i === nCol) continue
    let key = (hasHeader ? table[0][i] : '') || `col${i + 1}`
    key = key.slice(0, 60)
    while (used.has(key)) key = `${key}_${i + 1}`
    used.add(key)
    columns.push({ index: i, key })
  }

  const data = hasHeader ? table.slice(1) : table
  const firstLine = hasHeader ? 2 : 1
  if (!data.length) return { ...empty, columns: columns.map((c) => c.key), error: 'empty' }
  if (data.length > max) return { ...empty, columns: columns.map((c) => c.key), total: data.length, error: 'too_many' }

  const rows: CsvRecipient[] = []
  const invalid: CsvAudienceResult['invalid'] = []
  const seen = new Set<string>()
  let duplicates = 0
  data.forEach((r, i) => {
    const raw = r[pCol] ?? ''
    if (!raw) return void invalid.push({ line: firstLine + i, value: '', reason: 'missing_phone' })
    const phone = storePhone(raw, opts.country ?? 'PE')
    if (!phone) return void invalid.push({ line: firstLine + i, value: raw.slice(0, 40), reason: 'invalid_phone' })
    if (seen.has(phone)) return void duplicates++
    seen.add(phone)
    const name = nCol >= 0 ? (r[nCol] ?? '').slice(0, 200) : ''
    const fields: Record<string, string> = {}
    for (const c of columns) if (r[c.index]) fields[c.key] = r[c.index].slice(0, 500)
    rows.push({ phone, ...(name ? { name } : {}), ...(Object.keys(fields).length ? { fields } : {}) })
  })
  return { rows, invalid, duplicates, columns: columns.map((c) => c.key), total: data.length }
}

/** Example file offered for download in the wizard. */
export const CSV_EXAMPLE = 'telefono,nombre,ciudad,cupon\n987654321,Ana Pérez,Lima,ANA10\n+51 912 345 678,Luis Rojas,Arequipa,LUIS15\n'

/** Digits of a phone, and its last 8 (how contacts are matched across formats). */
export function phoneKeys(phone: string | null | undefined): string[] {
  const d = (phone ?? '').replace(/\D/g, '')
  if (!d) return []
  return d.length > 8 ? [d, d.slice(-8)] : [d]
}

/** phone digits / last 8 digits → the row's extra columns, to fill template variables. */
export function csvFieldIndex(rows: CsvRecipient[] | undefined): Map<string, Record<string, string>> {
  const m = new Map<string, Record<string, string>>()
  for (const r of rows ?? []) {
    if (!r.fields) continue
    for (const k of phoneKeys(r.phone)) if (!m.has(k)) m.set(k, r.fields)
  }
  return m
}

export function csvFieldsFor(index: Map<string, Record<string, string>>, phone: string | null | undefined): Record<string, string> | undefined {
  for (const k of phoneKeys(phone)) {
    const f = index.get(k)
    if (f) return f
  }
  return undefined
}
