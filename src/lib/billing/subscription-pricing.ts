// The monthly plan, in soles (Peru, charged with Culqi): base_price buys
// plan_tokens credits a month; extra credits cost step_price per step_tokens,
// prorated (S/ 39.90 for 2,000 credits + S/ 14.90 per 1,000 extra). Edited in
// the admin billing settings. Pure — safe on the client.

export interface SubscriptionPricing {
  currency: 'PEN'
  /** Credits the plan gives each month. */
  plan_tokens: number
  /** Credits per block of extra credits (the overage limit moves in these steps). */
  step_tokens: number
  /** Price of the plan, in soles with IGV. */
  base_price: number
  /** Price of each step_tokens extra credits, in soles with IGV. */
  step_price: number
}

export const DEFAULT_SUBSCRIPTION: SubscriptionPricing = {
  currency: 'PEN',
  plan_tokens: 2000,
  step_tokens: 1000,
  base_price: 39.9,
  step_price: 14.9,
}

const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max ? n : fallback
}

const cents2 = (n: number) => Math.round(n * 100) / 100

/**
 * Stored settings → valid prices. Settings saved before Peru-only kept the
 * soles in pen_base_price / pen_step_price (base_price was dollars): those win.
 */
export function normalizeSubscription(s: (Partial<SubscriptionPricing> & { pen_base_price?: unknown; pen_step_price?: unknown }) | null | undefined): SubscriptionPricing {
  const v = s ?? {}
  return {
    currency: 'PEN',
    plan_tokens: Math.round(num(v.plan_tokens, 100, 10_000_000, DEFAULT_SUBSCRIPTION.plan_tokens)),
    step_tokens: Math.round(num(v.step_tokens, 100, 100_000, DEFAULT_SUBSCRIPTION.step_tokens)),
    base_price: cents2(num(v.pen_base_price ?? v.base_price, 0.5, 1_000_000, DEFAULT_SUBSCRIPTION.base_price)),
    step_price: cents2(num(v.pen_step_price ?? v.step_price, 0, 1_000_000, DEFAULT_SUBSCRIPTION.step_price)),
  }
}

/** The plan's monthly price in cents (it gives plan_tokens credits). */
export function planCents(p: SubscriptionPricing): number {
  return Math.round(p.base_price * 100)
}

// One plan: base_price buys step_tokens credits a month. When they run out,
// extra credits are handed out up to the business's limit and only the ones
// used are billed, prorated at step_price per step_tokens (S/ 14.90 per 1,000:
// 100 credits = S/ 1.49), with the next renewal.

/** Extra-credit limit: the slider goes up to 9 × step_tokens; a business may type up to OVERAGE_MAX_STEPS. */
export const OVERAGE_SLIDER_STEPS = 9
export const OVERAGE_MAX_STEPS = 1000
export const DEFAULT_OVERAGE_STEPS = 9

/** Default extra-credit limit (9,000 credits). */
export function defaultOverageLimit(p: SubscriptionPricing): number {
  return DEFAULT_OVERAGE_STEPS * p.step_tokens
}

/** A valid extra-credit limit (whole steps, 1 to OVERAGE_MAX_STEPS), or null. */
export function validOverageLimit(raw: unknown, p: SubscriptionPricing): number | null {
  const n = typeof raw === 'string' ? Number(raw) : raw
  if (typeof n !== 'number' || !Number.isInteger(n) || n < p.step_tokens || n > OVERAGE_MAX_STEPS * p.step_tokens || n % p.step_tokens !== 0) return null
  return n
}

/** What `credits` extra credits cost, in cents (prorated, rounded to the cent). */
export function overageCentsFor(credits: number, p: SubscriptionPricing): number {
  if (credits <= 0 || p.step_tokens <= 0) return 0
  return Math.round((credits * Math.round(p.step_price * 100)) / p.step_tokens)
}

/** "S/ 39.90" (the currency argument is kept for callers; it is always soles). */
export function formatPlanCents(cents: number, _currency: string = 'PEN'): string {
  void _currency
  return `S/ ${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Peru's IGV (18 %) inside a price that already includes it: base + igv = total. */
export function igvBreakdown(totalCents: number): { base: number; igv: number } {
  const base = Math.round(totalCents / 1.18)
  return { base, igv: totalCents - base }
}
