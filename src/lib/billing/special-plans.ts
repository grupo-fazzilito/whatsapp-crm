// Special plans: made by the platform admin for clients with a contract (a
// viral account: 200,000 credits for S/ 450 a month). Never listed: the client
// subscribes with a hidden link (card, Culqi) or the admin assigns the plan and
// records the transfers (manual). The AI never stops on them: extra credits
// have no limit and are billed with the next month. Pure — safe on the client.
import { BILLABLE_ACTIONS, roundCost, type BillableAction } from './pricing'
import type { SubscriptionPricing } from './subscription-pricing'

export type SpecialPayment = 'card' | 'manual'

export interface SpecialPlan {
  id: string
  name: string
  /** Monthly price, cents of soles with IGV. */
  price_cents: number
  /** Credits each month. */
  credits: number
  /** Extra credits: step_price_cents per step_tokens, prorated. */
  step_tokens: number
  step_price_cents: number
  /** Credits per action that differ from the platform's. */
  action_costs: Partial<Record<BillableAction, number>>
  payment: SpecialPayment
  link_token: string
  is_active: boolean
  notes: string | null
}

/** Extra-credit limit of a special plan: none (the AI never stops). */
export const UNLIMITED_OVERAGE = 1_000_000_000

/** The plan as the standard plan's pricing shape (what Culqi and the extra credits use). */
export function specialPricing(p: Pick<SpecialPlan, 'price_cents' | 'credits' | 'step_tokens' | 'step_price_cents'>): SubscriptionPricing {
  return { currency: 'PEN', plan_tokens: p.credits, step_tokens: p.step_tokens, base_price: p.price_cents / 100, step_price: p.step_price_cents / 100 }
}

/** Stored overrides → only known actions with non-negative costs (steps of 0.1). */
export function cleanCosts(raw: unknown): Partial<Record<BillableAction, number>> {
  const out: Partial<Record<BillableAction, number>> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const a of BILLABLE_ACTIONS) {
    const v = (raw as Record<string, unknown>)[a]
    if (v === null || v === undefined || v === '') continue
    const n = typeof v === 'string' ? Number(v) : v
    if (typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1000) out[a] = roundCost(n)
  }
  return out
}

/** The platform's costs with the plan's own on top. */
export function mergeCosts(base: Record<BillableAction, number>, overrides: Partial<Record<BillableAction, number>> | null | undefined): Record<BillableAction, number> {
  return { ...base, ...(overrides ?? {}) }
}

export function planFromRow(row: {
  id: string
  name: string
  price_cents: number
  credits: number
  step_tokens: number
  step_price_cents: number
  action_costs: unknown
  payment: string
  link_token: string
  is_active: boolean
  notes: string | null
}): SpecialPlan {
  return {
    id: row.id,
    name: row.name,
    price_cents: row.price_cents,
    credits: row.credits,
    step_tokens: row.step_tokens,
    step_price_cents: row.step_price_cents,
    action_costs: cleanCosts(row.action_costs),
    payment: row.payment === 'manual' ? 'manual' : 'card',
    link_token: row.link_token,
    is_active: row.is_active,
    notes: row.notes,
  }
}

export interface SpecialPlanInput {
  name: string
  price_cents: number
  credits: number
  step_tokens: number
  step_price_cents: number
  action_costs: Partial<Record<BillableAction, number>>
  payment: SpecialPayment
  is_active: boolean
  notes: string | null
}

export type SpecialPlanError = 'invalid_name' | 'invalid_price' | 'invalid_credits' | 'invalid_extra' | 'invalid_payment'

/** What the admin typed (soles, not cents) → a valid plan, or the first field that is wrong. */
export function parseSpecialPlan(raw: unknown): { ok: true; value: SpecialPlanInput } | { ok: false; error: SpecialPlanError } {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 80) : ''
  if (!name) return { ok: false, error: 'invalid_name' }
  const soles = (v: unknown) => {
    const n = typeof v === 'string' ? Number(v) : v
    return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n * 100) : null
  }
  const price = soles(b.price)
  if (price === null || price < 50) return { ok: false, error: 'invalid_price' }
  const credits = typeof b.credits === 'string' ? Number(b.credits) : b.credits
  if (typeof credits !== 'number' || !Number.isInteger(credits) || credits < 1 || credits > 100_000_000) return { ok: false, error: 'invalid_credits' }
  const stepPrice = soles(b.step_price)
  const stepTokens = b.step_tokens === undefined ? 1000 : typeof b.step_tokens === 'string' ? Number(b.step_tokens) : b.step_tokens
  if (stepPrice === null || typeof stepTokens !== 'number' || !Number.isInteger(stepTokens) || stepTokens < 1 || stepTokens > 10_000_000) return { ok: false, error: 'invalid_extra' }
  if (b.payment !== 'card' && b.payment !== 'manual') return { ok: false, error: 'invalid_payment' }
  const notes = typeof b.notes === 'string' && b.notes.trim() ? b.notes.trim().slice(0, 1000) : null
  return {
    ok: true,
    value: { name, price_cents: price, credits, step_tokens: stepTokens, step_price_cents: stepPrice, action_costs: cleanCosts(b.action_costs), payment: b.payment, is_active: b.is_active !== false, notes },
  }
}

/** The client's view: no link, no notes. */
export interface SpecialPlanView {
  name: string
  price_cents: number
  credits: number
  step_tokens: number
  step_price_cents: number
  payment: SpecialPayment
}

export function planView(p: SpecialPlan): SpecialPlanView {
  return { name: p.name, price_cents: p.price_cents, credits: p.credits, step_tokens: p.step_tokens, step_price_cents: p.step_price_cents, payment: p.payment }
}
