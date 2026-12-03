import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { creditBalance } from '@/lib/billing/credits'
import { actionCost } from '@/lib/billing/pricing'
import { workspaceBillingSettings } from '@/lib/billing/special-plan-store'
import { nextExpiryView } from '@/lib/billing/next-expiry'
import { getTokenSubscription, hasActiveSubscription } from '@/lib/billing/subscriptions'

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
    paid,
    next_expiry: nextExpiryView(next.data, sub),
    enforce: settings.enforce,
    low: balance <= settings.low_credit_threshold,
    depleted: balance < actionCost('reply', settings),
  })
}
