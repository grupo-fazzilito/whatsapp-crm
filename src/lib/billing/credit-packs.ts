// Venezuela: prepaid credits bought with Mispidi (US dollars, charged in
// bolívares at the BCV rate). Credits never expire and every 1,000 bought add
// days of the paid plan. Pure: safe in tests and on the client.

/** Credits are bought in steps of this many (the minimum purchase too). */
export const PACK_STEP = 1000
/** Most credits in one purchase. */
export const MAX_PACK_CREDITS = 100_000
/** Credits bought in Venezuela "never" expire: their lots end on this date. */
export const NEVER_EXPIRES = new Date('2100-01-01T00:00:00.000Z')

export interface VenezuelaPricing {
  /** US$ cents per 1,000 credits. */
  price_cents: number
  /** Days of paid plan each 1,000 credits add. */
  plan_days: number
}

export const DEFAULT_VENEZUELA: VenezuelaPricing = { price_cents: 600, plan_days: 30 }

const int = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max ? n : fallback
}

export function normalizeVenezuela(stored: Partial<VenezuelaPricing> | null | undefined): VenezuelaPricing {
  return {
    price_cents: int(stored?.price_cents, 1, 1_000_000, DEFAULT_VENEZUELA.price_cents),
    plan_days: int(stored?.plan_days, 0, 365, DEFAULT_VENEZUELA.plan_days),
  }
}

/** The credits of a purchase: whole thousands, from 1,000 up to the maximum; null otherwise. */
export function validPackCredits(raw: unknown): number | null {
  const n = typeof raw === 'string' && raw.trim() ? Number(raw) : raw
  if (typeof n !== 'number' || !Number.isInteger(n) || n < PACK_STEP || n > MAX_PACK_CREDITS || n % PACK_STEP) return null
  return n
}

export interface PackQuote {
  credits: number
  /** US$ cents. */
  amount_cents: number
  /** Days of paid plan it adds. */
  plan_days: number
}

export function packQuote(credits: number, pricing: VenezuelaPricing): PackQuote {
  const packs = credits / PACK_STEP
  return { credits, amount_cents: packs * pricing.price_cents, plan_days: packs * pricing.plan_days }
}

/** The paid plan after a purchase: its days are added to what is left (or start now when it already ended). */
export function extendPaidUntil(current: Date | string | null | undefined, days: number, now = new Date()): Date {
  const base = current && new Date(current).getTime() > now.getTime() ? new Date(current) : now
  return new Date(base.getTime() + days * 86_400_000)
}

/** "US$ 6.00" */
export function formatUsd(cents: number): string {
  return `US$ ${(cents / 100).toFixed(2)}`
}
