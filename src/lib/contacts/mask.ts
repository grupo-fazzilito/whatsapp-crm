// Customer contact data (phone, email) masked for members without the
// "see contact data" permission. Pure (client and server). The server
// masks before anything leaves it: see ./mask-db.ts and the realtime hub.

export const MASK = '•'

/** "+51912345678" → "+51 9•• ••• 678". Short values keep only their last 2. */
export function maskPhone(v: string | null | undefined): string | null {
  if (!v) return v ?? null
  const s = v.replace(/\s+/g, '')
  if (s.length <= 5) return `${MASK.repeat(Math.max(s.length - 2, 1))}${s.slice(-2)}`
  const plus = s.startsWith('+')
  const digits = plus ? s.slice(1) : s
  const cc = plus && digits.length > 9 ? digits.slice(0, digits.length - 9) : ''
  const rest = digits.slice(cc.length)
  const shown = rest.slice(0, 1)
  const last = rest.slice(-3)
  const hidden = MASK.repeat(Math.max(rest.length - 4, 1))
  const body = `${shown}${hidden}${last}`.replace(/^(.{3})(.{3})/, '$1 $2 ')
  return `${plus ? '+' : ''}${cc}${cc ? ' ' : ''}${body}`
}

/** "ana.perez@gmail.com" → "a•••@gmail.com". */
export function maskEmail(v: string | null | undefined): string | null {
  if (!v) return v ?? null
  const at = v.indexOf('@')
  if (at < 1) return `${v.slice(0, 1)}${MASK.repeat(3)}`
  return `${v.slice(0, 1)}${MASK.repeat(3)}${v.slice(at)}`
}

/** An account id on a network (WhatsApp: the phone). */
export function maskExternalId(v: string | null | undefined): string | null {
  if (!v) return v ?? null
  return /^\+?\d{6,}$/.test(v) ? maskPhone(v) : `${MASK.repeat(4)}${v.slice(-3)}`
}

export function isMasked(v: unknown): boolean {
  return typeof v === 'string' && v.includes(MASK)
}

type Kind = 'phone' | 'email' | 'id'

/** Customer data columns, by table. */
export const MASKED_FIELDS: Record<string, Record<string, Kind>> = {
  contacts: { phone: 'phone', email: 'email' },
  contact_identities: { external_id: 'id' },
  orders: { customer_phone: 'phone', customer_email: 'email' },
  property_captures: { owner_phone: 'phone' },
  complaints: { phone: 'phone', email: 'email' },
  stock_waitlist: { phone: 'phone' },
}

/** Relation names that hold rows of a masked table (e.g. conversation.contacts). */
const RELATION_MODEL: Record<string, string> = { contact: 'contacts', contacts: 'contacts', contact_identities: 'contact_identities', identities: 'contact_identities', orders: 'orders', order: 'orders' }

const MASKERS: Record<Kind, (v: string | null | undefined) => string | null> = { phone: maskPhone, email: maskEmail, id: maskExternalId }

/** One row of `model`, its customer data masked (a copy). */
export function maskRow<T extends Record<string, unknown>>(model: string, row: T): T {
  const fields = MASKED_FIELDS[model]
  if (!fields) return row
  const out: Record<string, unknown> = { ...row }
  for (const [k, kind] of Object.entries(fields)) if (typeof out[k] === 'string') out[k] = MASKERS[kind](out[k] as string)
  return out as T
}

/** A query result (rows, nested relations, counts...) with every customer phone and email masked. */
export function maskDeep(value: unknown, model: string | null): unknown {
  if (Array.isArray(value)) return value.map((v) => maskDeep(v, model))
  // Only plain rows: dates, decimals, buffers... pass as they are.
  if (!isPlain(value)) return value
  const row = model ? maskRow(model, value) : { ...value }
  for (const [k, v] of Object.entries(row)) {
    if (Array.isArray(v) || isPlain(v)) row[k] = maskDeep(v, RELATION_MODEL[k] ?? (MASKED_FIELDS[k] ? k : null))
  }
  return row
}

function isPlain(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== 'object') return false
  const proto = Object.getPrototypeOf(v)
  return proto === Object.prototype || proto === null
}
