// Customer origin ("Origen de clientes") and campaign links ("Enlaces de
// campaña"). Client-safe and pure: codes, link targets, origin summaries.

export const CAMPAIGN_CHANNELS = ['whatsapp', 'instagram', 'messenger'] as const
export type CampaignChannel = (typeof CAMPAIGN_CHANNELS)[number]
export const isCampaignChannel = (v: unknown): v is CampaignChannel => CAMPAIGN_CHANNELS.includes(v as CampaignChannel)

/** Where a touch came from. Contacts without any touch are 'organic'. */
export type TouchSource = 'ad' | 'post' | 'link' | 'other'
export type OriginSource = TouchSource | 'organic'
export const ORIGIN_SOURCES: OriginSource[] = ['ad', 'post', 'link', 'other', 'organic']

// No 0/o, 1/l/i: codes are read off flyers and typed by hand.
const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
export const LINK_CODE_LENGTH = 6
const CODE_RE = /^[a-z0-9]{4,16}$/

/** Random link code (6 chars, ~887M combinations). */
export function newLinkCode(length = LINK_CODE_LENGTH): string {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) out += CODE_ALPHABET[b % CODE_ALPHABET.length]
  return out
}

export function isLinkCode(v: unknown): v is string {
  return typeof v === 'string' && CODE_RE.test(v)
}

/** "(ref: abc123)" at the end of the WhatsApp prefilled text. */
const REF_IN_TEXT = /\(\s*ref\s*:\s*([a-z0-9]{4,16})\s*\)/i

/** Our campaign code inside a customer's message, lower-cased; null when absent. */
export function extractRefCode(text: string | null | undefined): string | null {
  if (!text) return null
  const m = REF_IN_TEXT.exec(text)
  return m ? m[1].toLowerCase() : null
}

/** Prefilled WhatsApp text: the business's message followed by the code. */
export function withRefCode(message: string | null | undefined, code: string): string {
  const text = (message ?? '').trim()
  return `${text ? `${text} ` : ''}(ref: ${code})`
}

/** The parts of a connected channel a link needs. */
export interface LinkChannel {
  type: string
  external_id: string
  display_handle: string | null
  settings?: unknown
}

/** wa.me number, Instagram username or Facebook page id/username; null when unknown. */
export function channelAddress(ch: LinkChannel): string | null {
  const settings = (ch.settings ?? {}) as Record<string, unknown>
  if (ch.type === 'whatsapp') {
    const digits = (ch.display_handle ?? '').replace(/\D/g, '')
    return digits.length >= 8 ? digits : null
  }
  if (ch.type === 'instagram') {
    const u = (typeof settings.username === 'string' && settings.username) || ch.display_handle || ''
    const name = u.replace(/^@/, '').trim()
    return /^[A-Za-z0-9._]{1,30}$/.test(name) ? name : null
  }
  if (ch.type === 'messenger') {
    const page = typeof settings.page_id === 'string' && settings.page_id ? settings.page_id : ch.external_id
    return /^[A-Za-z0-9.]{1,64}$/.test(page) ? page : null
  }
  return null
}

/** Where /l/<code> sends the visitor. Null when the channel has no public address. */
export function linkTarget(link: { channel_type: string; code: string; message?: string | null }, ch: LinkChannel | null): string | null {
  if (!ch || ch.type !== link.channel_type) return null
  const address = channelAddress(ch)
  if (!address) return null
  const code = encodeURIComponent(link.code)
  switch (link.channel_type) {
    case 'whatsapp':
      return `https://wa.me/${address}?text=${encodeURIComponent(withRefCode(link.message, link.code))}`
    case 'instagram':
      return `https://ig.me/m/${encodeURIComponent(address)}?ref=${code}`
    case 'messenger':
      return `https://m.me/${encodeURIComponent(address)}?ref=${code}`
    default:
      return null
  }
}

/** Public short URL of a link. */
export function shortLinkUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, '')}/l/${code}`
}

// ------------------------------------------------------------
// Touches as shown in the contact panels
// ------------------------------------------------------------
export interface TouchView {
  id: string
  created_at: string
  channel_type: string
  source_type: TouchSource
  source_id: string | null
  ref: string | null
  headline: string | null
  body: string | null
  source_url: string | null
  media_url: string | null
  campaign_link_id: string | null
  link_name: string | null
}

/** `data` of the 'origin' conversation event (a line in the chat timeline). */
export interface OriginEventData {
  touch_id: string
  source_type: TouchSource
  channel_type: string
  source_id: string | null
  ref: string | null
  headline: string | null
  body: string | null
  source_url: string | null
  media_url: string | null
  link_id: string | null
  link_name: string | null
}

/** Only http(s) URLs from Meta are shown as links / images. */
export function safeUrl(u: unknown): string | null {
  if (typeof u !== 'string') return null
  try {
    const url = new URL(u)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}

/** Short title of a touch: the ad headline, the link name, the post or the ref. */
export function touchTitle(t: Pick<TouchView, 'headline' | 'link_name' | 'ref' | 'source_id' | 'body'>): string | null {
  return t.link_name || t.headline || t.body?.slice(0, 80) || t.ref || t.source_id || null
}

// ------------------------------------------------------------
// "Origen de clientes" report
// ------------------------------------------------------------
/** One new contact of the period with their first touch and what they bought. */
export interface OriginContactRow {
  contactId: string
  /** First touch's channel, else the first conversation's; null for contacts added by hand. */
  channelType: string | null
  sourceType: TouchSource | null
  sourceId: string | null
  headline: string | null
  linkId: string | null
  linkName: string | null
  orders: number
  revenue: number
  dealsWon: number
  dealsValue: number
}

export interface OriginRow {
  key: string
  label: string | null
  contacts: number
  /** Contacts with at least one order or won deal. */
  converted: number
  conversion: number | null
  orders: number
  revenue: number
  dealsWon: number
  dealsValue: number
}

export interface OriginReport {
  totals: OriginRow
  bySource: OriginRow[]
  byChannel: OriginRow[]
  byAd: OriginRow[]
  byLink: OriginRow[]
  /** True when the contacts of the period hit the row cap. */
  truncated: boolean
}

function emptyRow(key: string, label: string | null = null): OriginRow {
  return { key, label, contacts: 0, converted: 0, conversion: null, orders: 0, revenue: 0, dealsWon: 0, dealsValue: 0 }
}

function add(row: OriginRow, c: OriginContactRow) {
  row.contacts += 1
  if (c.orders > 0 || c.dealsWon > 0) row.converted += 1
  row.orders += c.orders
  row.revenue += c.revenue
  row.dealsWon += c.dealsWon
  row.dealsValue += c.dealsValue
}

const round2 = (n: number) => Math.round(n * 100) / 100

function finish(rows: Iterable<OriginRow>): OriginRow[] {
  return [...rows]
    .map((r) => ({ ...r, revenue: round2(r.revenue), dealsValue: round2(r.dealsValue), conversion: r.contacts ? r.converted / r.contacts : null }))
    .sort((a, b) => b.contacts - a.contacts || b.revenue - a.revenue || a.key.localeCompare(b.key))
}

/** Groups the period's new contacts by first touch: source, channel, ad and campaign link. */
export function summarizeOrigin(contacts: OriginContactRow[], truncated = false): OriginReport {
  const totals = emptyRow('total')
  const bySource = new Map<string, OriginRow>()
  const byChannel = new Map<string, OriginRow>()
  const byAd = new Map<string, OriginRow>()
  const byLink = new Map<string, OriginRow>()
  const bucket = (m: Map<string, OriginRow>, key: string, label: string | null) => {
    let r = m.get(key)
    if (!r) m.set(key, (r = emptyRow(key, label)))
    else if (!r.label && label) r.label = label
    return r
  }
  for (const c of contacts) {
    add(totals, c)
    add(bucket(bySource, c.sourceType ?? 'organic', null), c)
    add(bucket(byChannel, c.channelType ?? 'none', null), c)
    if (c.sourceType === 'ad') add(bucket(byAd, c.sourceId ?? c.headline ?? 'unknown', c.headline), c)
    if (c.sourceType === 'link' && c.linkId) add(bucket(byLink, c.linkId, c.linkName), c)
  }
  const [total] = finish([totals])
  return { totals: total, bySource: finish(bySource.values()), byChannel: finish(byChannel.values()), byAd: finish(byAd.values()), byLink: finish(byLink.values()), truncated }
}
