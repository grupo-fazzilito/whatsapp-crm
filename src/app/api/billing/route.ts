import { NextResponse } from 'next/server'
import { nextExpiryView } from '@/lib/billing/next-expiry'
import { requireWorkspace } from '@/lib/workspace/context'
import { creditBalance } from '@/lib/billing/credits'
import { getBillingSettings } from '@/lib/billing/settings'
import { assignedSpecialPlan, billedSpecialPlan } from '@/lib/billing/special-plan-store'
import { mergeCosts, planView, specialPricing } from '@/lib/billing/special-plans'
import { workspacePlan } from '@/lib/billing/plan-store'
import { getTokenSubscription } from '@/lib/billing/subscriptions'
import { overageUsage, subscriptionInvoices } from '@/lib/billing/overage'
import { culqiCheckout } from '@/lib/billing/culqi-subscriptions'
import { configFor } from '@/lib/billing/mispidi'
import { listPurchases } from '@/lib/billing/ve-purchases'
import { hasActiveSubscription } from '@/lib/billing/subscriptions'
import { marketOf } from '@/lib/workspace/countries'

/**
 * GET /api/billing (admins) → market, plan, balance, next expiry, prices, payer
 * data, recent movements, this month's usage by action and (Venezuela) the
 * credit purchases.
 */
export async function GET() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const ws = guard.ctx.workspace.id
  // A failed query reads as empty, as before.
  const safe = <T,>(p: Promise<T>) => p.then((data) => ({ data }), (err) => {
    console.error('[billing] query failed:', err instanceof Error ? err.message : err)
    return { data: null as T | null }
  })
  const db = guard.ctx.db
  const monthStart = new Date()
  monthStart.setUTCDate(1)
  monthStart.setUTCHours(0, 0, 0, 0)

  const market = marketOf(guard.ctx.workspace.country)
  // Its Culqi keys: sandbox when the admin marked it as a test business.
  const checkout = await culqiCheckout(ws).catch(() => null)
  const [billed, assigned] = await Promise.all([billedSpecialPlan(ws).catch(() => null), assignedSpecialPlan(ws).catch(() => null)])
  // Venezuela: prepaid credits with Mispidi, and the paid plan they bought.
  const [paid, purchases, paidUntil] = await Promise.all([
    hasActiveSubscription(ws),
    market === 'VE' ? listPurchases(ws).catch(() => []) : Promise.resolve([]),
    db.workspaces.findFirst({ where: { id: ws }, select: { paid_until: true } }).then((w) => w?.paid_until ?? null, () => null),
  ])
  const [subscription, overage, invoices, plan, balance, settings, account, lots, ledger, usage] = await Promise.all([
    getTokenSubscription(ws).catch(() => null),
    overageUsage(ws).catch(() => null),
    subscriptionInvoices(ws).catch(() => []),
    workspacePlan(ws),
    creditBalance(ws),
    getBillingSettings(),
    safe(db.billing_accounts.findFirst({ where: { workspace_id: ws }, select: { doc_type: true, doc_number: true, legal_name: true, email: true, address: true, city: true, phone: true } })),
    safe(db.credit_lots.findMany({ where: { credits_remaining: { gt: 0 }, expires_at: { gt: new Date() } }, select: { credits_remaining: true, expires_at: true, source: true }, orderBy: { expires_at: 'asc' }, take: 20 })),
    safe(db.credit_ledger.findMany({ select: { id: true, kind: true, credits: true, action: true, conversation_id: true, note: true, created_at: true }, orderBy: { created_at: 'desc' }, take: 50 })),
    safe(db.credit_ledger.findMany({ where: { kind: 'usage', created_at: { gte: monthStart } }, select: { action: true, credits: true }, take: 20000 })),
  ])

  const byAction: Record<string, number> = {}
  for (const u of usage.data ?? []) byAction[u.action ?? 'other'] = (byAction[u.action ?? 'other'] ?? 0) - u.credits
  const next = lots.data?.[0] ?? null

  return NextResponse.json({
    /** Peru (monthly plan, Culqi, soles) or Venezuela (prepaid credits, Mispidi, US$). */
    market,
    /** Has the paid plan now (either market). */
    paid,
    /** Venezuela: paid plan bought with credits, until then. */
    paid_until: paidUntil ? new Date(paidUntil).toISOString() : null,
    venezuela: market === 'VE' ? { pricing: settings.venezuela, ready: !!configFor(false), test_ready: !!configFor(true), purchases } : null,
    plan: { id: plan.id, name: plan.name, price: plan.price },
    balance,
    next_expiry: nextExpiryView(next, subscription),
    lots: lots.data ?? [],
    settings: {
      currency: 'PEN',
      expiry_months: settings.expiry_months,
      action_costs: mergeCosts(settings.action_costs, billed?.action_costs),
      low_credit_threshold: settings.low_credit_threshold,
      enforce: settings.enforce,
    },
    // Credits come with the monthly plan (Peru, Culqi, soles).
    subscription,
    /** Extra credits used this period (subscribers), billed prorated on the next invoice. */
    overage,
    /** Paid subscription invoices, newest first, with the extra credits each one carried. */
    invoices,
    // The plan the business pays (a special one has its own prices), or the one it may subscribe to.
    subscription_pricing: billed ? specialPricing(billed) : assigned?.payment === 'card' ? specialPricing(assigned) : settings.subscription,
    /** Its special plan this month, and the one assigned for the next renewal (or to subscribe to). */
    special_plan: billed ? planView(billed) : null,
    next_special_plan: assigned && assigned.id !== billed?.id ? planView(assigned) : null,
    /** Back to the standard plan at the next renewal. */
    back_to_standard: !!billed && !assigned,
    subscription_ready: !!checkout,
    /** Culqi Checkout runs in the browser with the public key (never the secret one). */
    culqi_public_key: checkout?.publicKey ?? null,
    account: account.data ?? null,
    ledger: ledger.data ?? [],
    usage_month: byAction,
  })
}
