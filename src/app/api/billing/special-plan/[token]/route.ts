import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { planByLink } from '@/lib/billing/special-plan-store'
import { planView, specialPricing } from '@/lib/billing/special-plans'
import { getTokenSubscription } from '@/lib/billing/subscriptions'
import { culqiCheckout } from '@/lib/billing/culqi-subscriptions'
import { checkRateLimit } from '@/lib/rate-limit'

/**
 * GET /api/billing/special-plan/:token (admins) → the special plan behind a
 * hidden link, to subscribe to it. 404 for a wrong, disabled or transfer-paid one.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const ws = guard.ctx.workspace.id
  // Guessing links: a few tries only.
  const limited = checkRateLimit(`special-plan:${guard.ctx.user.id}`, { limit: 20, windowMs: 10 * 60_000 })
  if (!limited.success) return NextResponse.json({ error: 'too_many_attempts' }, { status: 429 })
  const plan = await planByLink((await params).token)
  if (!plan) return NextResponse.json({ error: 'invalid_plan' }, { status: 404 })
  const [subscription, account, current, checkout] = await Promise.all([
    getTokenSubscription(ws).catch(() => null),
    guard.ctx.db.billing_accounts.findFirst({ where: { workspace_id: ws }, select: { doc_type: true, doc_number: true, legal_name: true, email: true, address: true, city: true, phone: true } }).catch(() => null),
    guard.ctx.db.workspaces.findFirst({ where: { id: ws }, select: { special_plan_id: true } }).catch(() => null),
    culqiCheckout(ws).catch(() => null),
  ])
  return NextResponse.json({
    plan: planView(plan),
    pricing: specialPricing(plan),
    subscription,
    /** Already assigned to this business (subscribed to it, or moving to it at the renewal). */
    assigned: current?.special_plan_id === plan.id,
    subscription_ready: !!checkout,
    culqi_public_key: checkout?.publicKey ?? null,
    account,
  })
}
