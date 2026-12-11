import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { creditBalance } from '@/lib/billing/credits'
import { actionCost } from '@/lib/billing/pricing'
import { workspaceBillingSettings } from '@/lib/billing/special-plan-store'
import { nextExpiryView } from '@/lib/billing/next-expiry'
import { getTokenSubscription, hasActiveSubscription } from '@/lib/billing/subscriptions'
import { getBillingSettings } from '@/lib/billing/settings'
import { assignedSpecialPlan } from '@/lib/billing/special-plan-store'
import { specialPricing } from '@/lib/billing/special-plans'
import { planCents } from '@/lib/billing/subscription-pricing'
import { marketOf } from '@/lib/workspace/countries'

/** GET /api/billing/status (any member) → balance, next expiry, low/depleted flags (banner + dashboard card). */
export async function GET() {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const ws = guard.ctx.workspace.id
  const [balance, settings, next, sub, paid] = await Promise.all([
    creditBalance(ws),
    workspaceBillingSettings(ws),
    guard.ctx.db.credit_lots
      .findFirst({ where: { credits_remaining: { gt: 0 }, expires_at: { gt: new Date() } }, select: { credits_remaining: true, expires_at: true, source: true }, orderBy: { expires_at: 'asc' } })
      .then((data) => ({ data }), () => ({ data: null })),
    getTokenSubscription(ws).catch(() => null),
    hasActiveSubscription(ws),
  ])
  return NextResponse.json({
    balance,
    reply_cost: actionCost('reply', settings),
    // Paid plan: testing agents is free.
    playground_cost: paid ? 0 : actionCost('playground', settings),
    playground_free: paid,
    social_caption_cost: actionCost('social_caption', settings),
    paid,
    /** Peru (subscribe to the monthly plan) or Venezuela (buy prepaid credits). */
    market: marketOf(guard.ctx.workspace.country),
    // Monthly price the business would pay to subscribe (the "Suscribirme" button; Peru only).
    plan_price_cents: paid || marketOf(guard.ctx.workspace.country) === 'VE' ? null : await subscribePriceCents(ws),
    // Venezuela: US$ cents per 1,000 prepaid credits (the "Comprar créditos" button).
    credit_price_cents: marketOf(guard.ctx.workspace.country) === 'VE' ? (await getBillingSettings()).venezuela.price_cents : null,
    next_expiry: nextExpiryView(next.data, sub),
    enforce: settings.enforce,
    low: balance <= settings.low_credit_threshold,
    depleted: balance < actionCost('reply', settings),
  })
}

/** Its assigned special plan's price (card payment), or the standard one. */
async function subscribePriceCents(ws: string): Promise<number | null> {
  const [assigned, settings] = await Promise.all([assignedSpecialPlan(ws).catch(() => null), getBillingSettings().catch(() => null)])
  const pricing = assigned?.payment === 'card' ? specialPricing(assigned) : settings?.subscription
  return pricing ? planCents(pricing) : null
}
