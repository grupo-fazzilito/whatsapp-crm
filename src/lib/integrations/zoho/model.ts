// Zoho CRM ↔ Whasalia: pure helpers (settings, field mapping, hashes for
// loop prevention, note texts, backoff, credits). No I/O — safe in unit
// tests (server side: it uses node:crypto; the client imports ./shared).
import { createHash, createHmac } from 'crypto'

import { CONVERSATION_MODES, DEFAULT_FIELD_MAP, DIRECTIONS, LOCAL_FIELDS, type ConversationMode, type Direction, type FieldMapping } from './shared'

export * from './shared'

export interface ZohoSettings {
  direction: Direction
  conversations: ConversationMode
  field_map: FieldMapping[]
  /** Whasalia pipeline stage id → Zoho Deal `Stage` value */
  stage_map: Record<string, string>
}

export const DEFAULT_SETTINGS: ZohoSettings = { direction: 'to_zoho', conversations: 'last_message', field_map: DEFAULT_FIELD_MAP, stage_map: {} }

const API_NAME_RE = /^[A-Za-z][A-Za-z0-9_]{0,99}$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isLocalSource(v: unknown): v is string {
  return typeof v === 'string' && ((LOCAL_FIELDS as readonly string[]).includes(v) || (v.startsWith('cf:') && UUID_RE.test(v.slice(3))))
}

export function normalizeFieldMap(raw: unknown): FieldMapping[] {
  if (!Array.isArray(raw)) return DEFAULT_FIELD_MAP
  const out: FieldMapping[] = []
  const seen = new Set<string>()
  for (const m of raw.slice(0, 60)) {
    const source = (m as FieldMapping | null)?.source
    const target = (m as FieldMapping | null)?.target
    if (!isLocalSource(source) || typeof target !== 'string' || !API_NAME_RE.test(target) || seen.has(target)) continue
    seen.add(target)
    out.push({ source, target })
  }
  return out
}

export function normalizeSettings(raw: unknown): ZohoSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const stage_map: Record<string, string> = {}
  if (r.stage_map && typeof r.stage_map === 'object') {
    for (const [k, v] of Object.entries(r.stage_map as Record<string, unknown>)) {
      if (UUID_RE.test(k) && typeof v === 'string' && v.trim()) stage_map[k] = v.trim().slice(0, 120)
    }
  }
  return {
    direction: (DIRECTIONS as readonly string[]).includes(r.direction as string) ? (r.direction as Direction) : DEFAULT_SETTINGS.direction,
    conversations: (CONVERSATION_MODES as readonly string[]).includes(r.conversations as string) ? (r.conversations as ConversationMode) : DEFAULT_SETTINGS.conversations,
    field_map: 'field_map' in r ? normalizeFieldMap(r.field_map) : DEFAULT_FIELD_MAP,
    stage_map,
  }
}

export const sendsToZoho = (d: Direction) => d === 'to_zoho' || d === 'both'
export const receivesFromZoho = (d: Direction) => d === 'from_zoho' || d === 'both'

// ------------------------------------------------------------------ origin

export interface ContactOrigin {
  source_type: string
  headline: string | null
  link_name: string | null
}

const ORIGIN_TEXT = {
  es: { ad: 'Anuncio', post: 'Publicación', link: 'Enlace de campaña', other: 'Otro', organic: 'Orgánico' },
  en: { ad: 'Ad', post: 'Post', link: 'Campaign link', other: 'Other', organic: 'Organic' },
} as const

/** Lead source of a contact's first touch: "Anuncio", "Publicación", "Enlace de campaña" or "Orgánico". */
export function originKind(origin: ContactOrigin | null, locale = 'es'): string {
  const t = ORIGIN_TEXT[locale === 'en' ? 'en' : 'es']
  if (!origin) return t.organic
  return t[(origin.source_type as 'ad' | 'post' | 'link' | 'other') in t ? (origin.source_type as 'ad' | 'post' | 'link' | 'other') : 'other']
}

/** The ad headline or the campaign link name, when there is one. */
export function originDetail(origin: ContactOrigin | null): string | null {
  if (!origin) return null
  return (origin.source_type === 'link' ? origin.link_name || origin.headline : origin.headline || origin.link_name)?.trim() || null
}

/** "Anuncio: Promo navidad" / "Enlace de campaña: Influencer Ana" / "Orgánico". */
export function originLabel(origin: ContactOrigin | null, locale = 'es'): string {
  const kind = originKind(origin, locale)
  const detail = originDetail(origin)
  return (detail ? `${kind}: ${detail}` : kind).slice(0, 120)
}

// ------------------------------------------------------------------ contacts

export interface LocalContact {
  id: string
  name: string | null
  phone: string | null
  email: string | null
  company: string | null
  /** custom_field id → value */
  custom: Record<string, string | null>
  origin: ContactOrigin | null
  tags: string[]
}

export type ZohoContactModule = 'Leads' | 'Contacts'

const MAX_LEN: Record<string, number> = { Last_Name: 80, First_Name: 40, Email: 100, Phone: 30, Mobile: 30, Company: 200, Lead_Source: 120 }

function clean(v: string | null | undefined): string | null {
  const s = typeof v === 'string' ? v.trim() : ''
  return s ? s : null
}

export function sourceValue(c: LocalContact, source: string, locale = 'es'): string | null {
  switch (source) {
    case 'name':
      return clean(c.name)
    case 'phone':
      return clean(c.phone)
    case 'email':
      return clean(c.email)
    case 'company':
      return clean(c.company)
    case 'origin':
      return originLabel(c.origin, locale)
    case 'origin_detail':
      return originDetail(c.origin)
    default:
      return source.startsWith('cf:') ? clean(c.custom[source.slice(3)]) : null
  }
}

/** What Last_Name gets when the contact has no name (Zoho requires it). */
export function displayName(c: Pick<LocalContact, 'name' | 'phone' | 'email'>): string {
  return clean(c.name) ?? clean(c.phone) ?? clean(c.email) ?? 'Whasalia'
}

/**
 * Zoho record for a contact. `allowed` = API names that exist in the
 * module (from the Fields metadata API); unknown targets are dropped there.
 * Contacts have no `Company` (it's the Account lookup), so it never goes there.
 */
export function contactRecord(c: LocalContact, map: FieldMapping[], module: ZohoContactModule, allowed: Set<string> | null = null, locale = 'es'): Record<string, string> {
  const rec: Record<string, string> = {}
  for (const m of map) {
    if (module === 'Contacts' && m.target === 'Company' && !allowed?.has('Company')) continue
    if (allowed && !allowed.has(m.target) && m.target !== 'Last_Name') continue
    const v = sourceValue(c, m.source, locale)
    if (v === null) continue
    rec[m.target] = v.slice(0, MAX_LEN[m.target] ?? 255)
  }
  if (!rec.Last_Name) rec.Last_Name = displayName(c).slice(0, MAX_LEN.Last_Name)
  return rec
}

/** Profile values as both sides should hold them; the base of the loop-prevention hash. */
export interface ProfileValues {
  name: string | null
  phone: string | null
  email: string | null
  company: string | null
}

export function profileHash(v: ProfileValues): string {
  const norm = {
    n: (clean(v.name) ?? '').toLowerCase(),
    p: (v.phone ?? '').replace(/\D/g, ''),
    e: (clean(v.email) ?? '').toLowerCase(),
    c: (clean(v.company) ?? '').toLowerCase(),
  }
  return createHash('sha256').update(JSON.stringify(norm)).digest('hex').slice(0, 32)
}

/** Hash of what Zoho holds after we push `c` (the name falls back like Last_Name does). */
export function pushedProfileHash(c: LocalContact, map: FieldMapping[], module: ZohoContactModule): string {
  const has = (src: string) => map.some((m) => m.source === src && !(module === 'Contacts' && m.target === 'Company'))
  return profileHash({
    name: has('name') ? displayName(c) : null,
    phone: has('phone') ? clean(c.phone) : null,
    email: has('email') ? clean(c.email) : null,
    company: has('company') ? clean(c.company) : null,
  })
}

type ZohoRecord = Record<string, unknown>

function str(v: unknown): string | null {
  if (typeof v === 'string') return clean(v)
  if (typeof v === 'number') return String(v)
  if (v && typeof v === 'object' && typeof (v as { name?: unknown }).name === 'string') return clean((v as { name: string }).name)
  return null
}

/**
 * Profile values of a Zoho Lead/Contact read back through the same mapping
 * (First_Name + Last_Name become the name; Account_Name is the company of a Contact).
 */
export function profileFromZoho(rec: ZohoRecord, map: FieldMapping[]): ProfileValues {
  const first = (src: string) => {
    for (const m of map) if (m.source === src) {
      const v = str(rec[m.target])
      if (v) return v
    }
    return null
  }
  let name = first('name')
  const nameTarget = map.find((m) => m.source === 'name')?.target
  if (nameTarget === 'Last_Name' && str(rec.First_Name)) name = `${str(rec.First_Name)} ${name ?? ''}`.trim()
  const hasCompany = map.some((m) => m.source === 'company')
  return {
    name,
    phone: map.some((m) => m.source === 'phone') ? first('phone') : null,
    email: map.some((m) => m.source === 'email') ? first('email') : null,
    company: hasCompany ? (first('company') ?? str(rec.Account_Name)) : null,
  }
}

// ------------------------------------------------------------------ deals

export interface LocalDeal {
  id: string
  title: string
  value: number
  status: string
  stage_id: string
  stage_name: string
  expected_close_date: string | null
}

const WON = ['closed won', 'cerrado ganado', 'ganado', 'won']
const LOST = ['closed lost', 'cerrado perdido', 'perdido', 'lost', 'closed-lost to competition']

/** Zoho Stage for a deal: the mapping, else a stage with the same name, else won/lost, else the first stage. */
export function zohoStageFor(deal: Pick<LocalDeal, 'stage_id' | 'stage_name' | 'status'>, stageMap: Record<string, string>, zohoStages: string[]): string {
  const mapped = stageMap[deal.stage_id]
  if (mapped) return mapped
  const same = zohoStages.find((s) => s.toLowerCase() === deal.stage_name.trim().toLowerCase())
  if (same) return same
  const pick = (names: string[]) => zohoStages.find((s) => names.includes(s.toLowerCase()))
  if (deal.status === 'won') return pick(WON) ?? 'Closed Won'
  if (deal.status === 'lost') return pick(LOST) ?? 'Closed Lost'
  return zohoStages[0] ?? 'Qualification'
}

/** Our stage for a Zoho Stage, within the deal's pipeline: the mapping first, then the same name. */
export function localStageFor(zohoStage: string, stages: { id: string; name: string }[], stageMap: Record<string, string>): string | null {
  const z = zohoStage.trim().toLowerCase()
  const mapped = stages.find((s) => stageMap[s.id]?.trim().toLowerCase() === z)
  if (mapped) return mapped.id
  return stages.find((s) => s.name.trim().toLowerCase() === z)?.id ?? null
}

export function dealRecord(d: LocalDeal, stage: string, contact: { module: string; id: string } | null, today = new Date()): Record<string, unknown> {
  const close = d.expected_close_date ?? new Date(today.getTime() + 30 * 86400_000).toISOString().slice(0, 10)
  const rec: Record<string, unknown> = {
    Deal_Name: d.title.slice(0, 120) || 'Whasalia',
    Stage: stage,
    Amount: Number.isFinite(d.value) ? d.value : 0,
    Closing_Date: close,
  }
  if (contact?.module === 'Contacts') rec.Contact_Name = { id: contact.id }
  return rec
}

export function dealHash(v: { title: string; amount: number; stage: string }): string {
  return createHash('sha256').update(JSON.stringify([v.title.trim().toLowerCase(), Number(v.amount) || 0, v.stage.trim().toLowerCase()])).digest('hex').slice(0, 32)
}

// ------------------------------------------------------------------ notes

const NOTE_TEXT = {
  es: {
    title: 'Chat en Whasalia',
    closed: (d: string, ch: string) => `Chat cerrado el ${d}${ch ? ` (${ch})` : ''}.`,
    last: 'Último mensaje',
    open: 'Ver el chat en Whasalia',
    summary: 'Resumen (IA)',
    intent: 'Qué busca',
    pending: 'Pendiente',
    next: 'Siguiente paso',
    noCredits: 'No se generó el resumen con IA porque el negocio no tiene créditos; se envía el último mensaje.',
  },
  en: {
    title: 'Whasalia chat',
    closed: (d: string, ch: string) => `Chat closed on ${d}${ch ? ` (${ch})` : ''}.`,
    last: 'Last message',
    open: 'Open the chat in Whasalia',
    summary: 'Summary (AI)',
    intent: 'Looking for',
    pending: 'Pending',
    next: 'Next step',
    noCredits: 'The AI summary was not generated because the business has no credits; the last message is sent instead.',
  },
} as const

export interface NoteInput {
  locale: string
  closedAt: string
  channel: string | null
  lastMessage: string | null
  url: string
  summary?: { key_points: string[]; customer_intent: string; pending: string[]; next_step: string } | null
  noCredits?: boolean
}

export function noteContent(n: NoteInput): { title: string; content: string } {
  const t = NOTE_TEXT[n.locale === 'en' ? 'en' : 'es']
  const lines = [t.closed(n.closedAt, n.channel ?? '')]
  if (n.summary) {
    lines.push('', `${t.summary}:`)
    for (const p of n.summary.key_points) lines.push(`• ${p}`)
    if (n.summary.customer_intent) lines.push(`${t.intent}: ${n.summary.customer_intent}`)
    if (n.summary.pending.length) lines.push(`${t.pending}: ${n.summary.pending.join('; ')}`)
    if (n.summary.next_step) lines.push(`${t.next}: ${n.summary.next_step}`)
  } else {
    if (n.noCredits) lines.push('', t.noCredits)
    if (n.lastMessage) lines.push('', `${t.last}: «${n.lastMessage.slice(0, 1000)}»`)
  }
  lines.push('', `${t.open}: ${n.url}`)
  return { title: t.title, content: lines.join('\n').slice(0, 30_000) }
}

// ------------------------------------------------------------------ queue, limits

export const MAX_ATTEMPTS = 8

/** Exponential backoff: 1, 2, 4… minutes, capped at 6 hours. */
export function backoffMs(attempts: number): number {
  return Math.min(2 ** Math.max(0, attempts - 1) * 60_000, 6 * 3600_000)
}

/** Free edition: 5,000 API credits per 24 h (https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html). */
export const FREE_DAILY_CREDITS = 5000
/** The backfill stops at this share of the day's credits, leaving room for live changes. */
export const BACKFILL_SHARE = 0.8
/** Zoho allows 5 concurrent calls per org and app on the Free edition. */
export const MAX_CONCURRENCY = 5
/** Records per insert/update/upsert call. */
export const BATCH_SIZE = 100

/** Credits of a records write: 1 per 10 records (api-limits). */
export function writeCredits(records: number): number {
  return Math.max(1, Math.ceil(records / 10))
}

/** Notification payload (https://www.zoho.com/crm/developer/docs/api/v8/notifications/overview.html). */
export interface ZohoNotification {
  channel_id: string
  token: string | null
  module: string
  operation: string
  ids: string[]
}

export function parseNotification(body: unknown): ZohoNotification | null {
  if (!body || typeof body !== 'object') return null
  const b = body as Record<string, unknown>
  const channel = typeof b.channel_id === 'number' || typeof b.channel_id === 'string' ? String(b.channel_id) : null
  const ids = Array.isArray(b.ids) ? b.ids.map((x) => String(x)).filter((x) => /^\d{1,30}$/.test(x)) : []
  if (!channel || typeof b.module !== 'string') return null
  return { channel_id: channel, token: typeof b.token === 'string' ? b.token : null, module: b.module, operation: typeof b.operation === 'string' ? b.operation : '', ids }
}

/** Key for the OAuth `state` HMAC (workspace + user + nonce + expiry), derived from ENCRYPTION_KEY. */
export function zohoStateSecret(encryptionKey = process.env.ENCRYPTION_KEY ?? ''): Buffer {
  if (!encryptionKey) throw new Error('ENCRYPTION_KEY is not set')
  return createHmac('sha256', encryptionKey).update('zoho-oauth-state').digest()
}
