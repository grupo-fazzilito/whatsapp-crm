import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { getBillingSettings } from './settings'
import { billedSpecialPlan } from './special-plan-store'
import { validOverageLimit } from './subscription-pricing'

// The monthly plan (Peru, Culqi, soles): plan_tokens credits a month plus
// extra credits when they run out, collected with the next renewal (see
// ./culqi-subscriptions and ./overage). This file reads the plan's state.

export interface TokenSubscription {
  tokens: number
  price_cents: number
  currency: string
  status: string
  current_period_end: string | null
  cancel_at_period_end: boolean
  /** Most extra credits a month. */
  overage_limit: number
  /** Who charges it: always 'culqi' (Peru, soles). */
  provider: string
  /** Culqi: the saved card ("Visa •••• 1111"). */
  card_label: string | null
  /** Why the last renewal failed (Culqi). */
  last_error: string | null
  /** When the business first subscribed. */
  started_at: string
}

/** Grace after the period end, so tokens don't vanish while the renewal invoice is being paid. */
const GRACE_MS = 3 * 86_400_000

const ACTIVE = new Set(['active', 'trialing', 'past_due'])

export async function getTokenSubscription(workspaceId: string): Promise<TokenSubscription | null> {
  const row = await prisma.token_subscriptions.findUnique({ where: { workspace_id: workspaceId } })
  if (!row) return null
  return {
    tokens: row.tokens,
    price_cents: row.price_cents,
    currency: row.currency,
    status: row.status,
    current_period_end: row.current_period_end ? new Date(row.current_period_end).toISOString() : null,
    cancel_at_period_end: row.cancel_at_period_end,
    overage_limit: row.overage_limit,
    provider: row.provider,
    card_label: row.card_label,
    last_error: row.last_error,
    started_at: new Date(row.created_at).toISOString(),
  }
}

/**
 * True while the workspace has the paid plan: Peru's monthly plan (active,
 * trial or a renewal being retried, up to a few days past its period end) or
 * the days bought with prepaid credits (Venezuela, `paid_until`). Unlimited
 * accounts and the other paid features. False on a DB error (treated as the free plan).
 */
export async function hasActiveSubscription(workspaceId: string, now = new Date()): Promise<boolean> {
  try {
    const [row, ws] = await Promise.all([
      prisma.token_subscriptions.findUnique({ where: { workspace_id: workspaceId }, select: { status: true, current_period_end: true } }),
      prisma.workspaces.findUnique({ where: { id: workspaceId }, select: { paid_until: true } }),
    ])
    if (ws?.paid_until && new Date(ws.paid_until).getTime() > now.getTime()) return true
    if (!row || !ACTIVE.has(row.status)) return false
    return !row.current_period_end || new Date(row.current_period_end).getTime() + GRACE_MS > now.getTime()
  } catch (err) {
    console.error('[billing] hasActiveSubscription failed:', err instanceof Error ? err.message : err)
    return false
  }
}

/** Changes the most extra credits a subscriber may use a month (from now on, this period included). */
export async function setOverageLimit(workspaceId: string, raw: unknown): Promise<{ ok: true; overage_limit: number } | { ok: false; error: 'invalid_limit' | 'not_subscribed' }> {
  // Special plans have no limit: the AI never stops.
  if (await billedSpecialPlan(workspaceId)) return { ok: false, error: 'invalid_limit' }
  const limit = validOverageLimit(raw, (await getBillingSettings()).subscription)
  if (!limit) return { ok: false, error: 'invalid_limit' }
  const done = await prisma.token_subscriptions.updateMany({ where: { workspace_id: workspaceId }, data: { overage_limit: limit, updated_at: new Date() } })
  if (!done.count) return { ok: false, error: 'not_subscribed' }
  return { ok: true, overage_limit: limit }
}
