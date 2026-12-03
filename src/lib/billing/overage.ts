import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { workspacePricing } from './special-plan-store'
import { overageCentsFor, type SubscriptionPricing } from './subscription-pricing'

// Extra credits for subscribers. When a subscribed business runs out of
// credits, more are handed out at once (lots of up to 1,000), up to the limit
// it set. Only what is actually used is billed, prorated (S/ 14.90 per 1,000 →
// 100 credits = S/ 1.49): when the period closes the used extra credits are
// counted, the rest expire, and the Culqi renewal charge collects the amount.

const ACTIVE = new Set(['active', 'trialing', 'past_due'])
/** Same grace as the plan's credits: the renewal may take a few days to be paid. */
const GRACE_MS = 3 * 86_400_000

export interface OverageUsage {
  /** Most extra credits this month. */
  limit: number
  /** Extra credits used so far this period, and what they cost (cents). */
  credits: number
  cents: number
}

interface Current {
  periodEnd: Date
  limit: number
}

/** The subscriber's open period, or null (not subscribed, or past its grace). */
async function currentPeriod(workspaceId: string, now: Date): Promise<Current | null> {
  const sub = await prisma.token_subscriptions.findUnique({
    where: { workspace_id: workspaceId },
    select: { status: true, current_period_end: true, overage_limit: true },
  })
  if (!sub || !ACTIVE.has(sub.status) || !sub.current_period_end) return null
  const periodEnd = new Date(sub.current_period_end)
  if (periodEnd.getTime() + GRACE_MS <= now.getTime()) return null
  return { periodEnd, limit: sub.overage_limit }
}

/**
 * Hands out extra credits until the balance covers `needed`, within the
 * limit. Returns the credits added (0: not subscribed, at the limit, or not
 * needed) and whether they are the first extra credits of the period.
 * Serialized per workspace, so concurrent replies never double up.
 */
export async function topUpOverage(workspaceId: string, needed: number, now = new Date()): Promise<{ added: number; first: boolean }> {
  const cur = await currentPeriod(workspaceId, now)
  if (!cur) return { added: 0, first: false }
  const lot = (await workspacePricing(workspaceId)).step_tokens
  const expires = new Date(cur.periodEnd.getTime() + GRACE_MS)

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`overage:${workspaceId}`}))::text AS locked`
    const [row] = await tx.$queryRaw<{ v: unknown }[]>`SELECT public.credit_balance(${workspaceId}::uuid) AS v`
    let balance = Number(row?.v ?? 0)
    const given = await tx.subscription_overage_grants.aggregate({ where: { workspace_id: workspaceId, period_end: cur.periodEnd }, _sum: { credits: true } })
    const before = given._sum.credits ?? 0
    let room = cur.limit - before
    let added = 0
    while (balance < needed && room > 0) {
      const credits = Math.min(lot, room)
      const [g] = await tx.$queryRaw<{ id: string }[]>`SELECT public.grant_credits(${workspaceId}::uuid, ${credits}::int, 'overage', ${expires}::timestamptz, 'extra credits'::text)::text AS id`
      await tx.subscription_overage_grants.create({ data: { workspace_id: workspaceId, period_end: cur.periodEnd, lot_id: g.id, credits } })
      balance += credits
      room -= credits
      added += credits
    }
    return { added, first: added > 0 && before === 0 }
  })
}

/** True when a subscriber may still get extra credits this period. Never throws. */
export async function overageRoom(workspaceId: string, now = new Date()): Promise<boolean> {
  try {
    const cur = await currentPeriod(workspaceId, now)
    if (!cur) return false
    const given = await prisma.subscription_overage_grants.aggregate({ where: { workspace_id: workspaceId, period_end: cur.periodEnd }, _sum: { credits: true } })
    return (given._sum.credits ?? 0) < cur.limit
  } catch {
    return false
  }
}

/**
 * Extra credits used from a period's lots: handed out, minus what is left and
 * what already expired (expiry zeroes the lot but logs how much it took).
 */
async function usedInPeriod(workspaceId: string, periodEnd: Date): Promise<number> {
  const [row] = await prisma.$queryRaw<{ used: unknown }[]>`
    SELECT COALESCE(SUM(l.credits_total - l.credits_remaining + COALESCE((
      SELECT SUM(e.credits) FROM public.credit_ledger e WHERE e.lot_id = l.id AND e.kind = 'expiry'
    ), 0)), 0) AS used
    FROM public.subscription_overage_grants g
    JOIN public.credit_lots l ON l.id = g.lot_id
    WHERE g.workspace_id = ${workspaceId}::uuid AND g.period_end = ${periodEnd}`
  return Math.max(0, Number(row?.used ?? 0))
}

/** The prices of the plan the business is billed with (soles): a special plan has its own. */
async function pricingOf(workspaceId: string): Promise<SubscriptionPricing> {
  return workspacePricing(workspaceId)
}

/**
 * Closes every ended period that had extra credits (once each): counts what
 * was used, expires the rest and records the amount, which the Culqi renewal
 * charge collects. Returns the cents recorded.
 */
export async function closeOverage(workspaceId: string, opts: { includeCurrent?: boolean; now?: Date } = {}): Promise<number> {
  const now = opts.now ?? new Date()
  // A little slack for clocks around the period end.
  const cutoff = opts.includeCurrent ? new Date(8.64e15) : new Date(now.getTime() + 3_600_000)
  const ended = await prisma.subscription_overage_grants.findMany({
    where: { workspace_id: workspaceId, period_end: { lte: cutoff } },
    distinct: ['period_end'],
    select: { period_end: true },
  })
  const pricing = await pricingOf(workspaceId)
  let recorded = 0
  for (const { period_end } of ended) {
    const periodEnd = new Date(period_end)
    const already = await prisma.subscription_overage_periods.findUnique({ where: { workspace_id_period_end: { workspace_id: workspaceId, period_end: periodEnd } } })
    if (already) continue
    const used = await usedInPeriod(workspaceId, periodEnd)
    const cents = overageCentsFor(used, pricing)
    try {
      await prisma.subscription_overage_periods.create({ data: { workspace_id: workspaceId, period_end: periodEnd, credits_used: used, amount_cents: cents } })
    } catch {
      continue // closed by a concurrent delivery
    }
    // What was not used isn't billed and goes away with the period.
    await prisma.$executeRaw`UPDATE public.credit_lots SET expires_at = NOW() WHERE credits_remaining > 0 AND id IN (
      SELECT lot_id FROM public.subscription_overage_grants WHERE workspace_id = ${workspaceId}::uuid AND period_end = ${periodEnd})`
    await prisma.$queryRaw`SELECT public.expire_credit_lots()::text AS n`
    recorded += cents
  }
  return recorded
}

/**
 * Billing cron: periods that ended a day ago and were never closed (the
 * renewal didn't run) are closed now; the next renewal collects the amount.
 */
export async function closeStaleOverage(now = new Date()): Promise<number> {
  const rows = await prisma.$queryRaw<{ workspace_id: string }[]>`
    SELECT DISTINCT g.workspace_id::text AS workspace_id FROM public.subscription_overage_grants g
    WHERE g.period_end < ${new Date(now.getTime() - 86_400_000)}
      AND NOT EXISTS (SELECT 1 FROM public.subscription_overage_periods p WHERE p.workspace_id = g.workspace_id AND p.period_end = g.period_end)
    LIMIT 100`
  for (const r of rows) await closeOverage(r.workspace_id, { now }).catch((err) => console.error('[overage] close failed:', err instanceof Error ? err.message : err))
  return rows.length
}

/** Extra credits used in the current period, for the billing screen. */
export async function overageUsage(workspaceId: string, pricing?: SubscriptionPricing): Promise<OverageUsage | null> {
  const sub = await prisma.token_subscriptions.findUnique({ where: { workspace_id: workspaceId }, select: { overage_limit: true, current_period_end: true } })
  if (!sub) return null
  const p = pricing ?? (await pricingOf(workspaceId))
  const used = sub.current_period_end ? await usedInPeriod(workspaceId, new Date(sub.current_period_end)) : 0
  return { limit: sub.overage_limit, credits: used, cents: overageCentsFor(used, p) }
}

export interface InvoiceView {
  id: string
  created_at: string
  reason: string | null
  amount_cents: number
  currency: string
  credits: number
  hosted_url: string | null
  /** The month this charge pays for. */
  period_start: string | null
  period_end: string | null
  /** Extra credits of the previous month billed on this invoice. */
  overage_credits: number
  overage_cents: number
  /** Its SUNAT boleta / factura, once there is one. */
  receipt: ReceiptView | null
}

export interface ReceiptView {
  kind: string
  /** "B001-42" once SUNAT numbered it */
  number: string | null
  status: string
}

/** Extra credits billed on each invoice (a renewal can carry several closed months). */
export async function overageByInvoice(where: { workspace_id?: string; invoice_id?: string }): Promise<Map<string, { credits: number; cents: number }>> {
  const periods = await prisma.subscription_overage_periods.findMany({
    where: { ...(where.workspace_id ? { workspace_id: where.workspace_id } : {}), invoice_id: where.invoice_id ?? { not: null } },
    select: { invoice_id: true, credits_used: true, amount_cents: true },
  })
  const out = new Map<string, { credits: number; cents: number }>()
  for (const p of periods) {
    const cur = out.get(p.invoice_id!) ?? { credits: 0, cents: 0 }
    out.set(p.invoice_id!, { credits: cur.credits + p.credits_used, cents: cur.cents + p.amount_cents })
  }
  return out
}

/** The business's paid subscription invoices (newest first) for Settings → Billing. */
export async function subscriptionInvoices(workspaceId: string, take = 24): Promise<InvoiceView[]> {
  const [rows, byInvoice] = await Promise.all([
    prisma.subscription_invoices.findMany({
      where: { workspace_id: workspaceId },
      orderBy: { created_at: 'desc' },
      take,
      include: { sunat_receipts: { select: { kind: true, serie: true, numero: true, status: true } } },
    }),
    overageByInvoice({ workspace_id: workspaceId }),
  ])
  return rows.map((r) => {
    const o = byInvoice.get(r.invoice_id)
    const sr = r.sunat_receipts
    return {
      id: r.invoice_id,
      created_at: new Date(r.created_at).toISOString(),
      reason: r.reason,
      amount_cents: r.amount_cents,
      currency: r.currency,
      credits: r.tokens,
      hosted_url: r.hosted_url,
      period_start: r.period_start ? new Date(r.period_start).toISOString() : null,
      period_end: r.period_end ? new Date(r.period_end).toISOString() : null,
      overage_credits: o?.credits ?? 0,
      overage_cents: o?.cents ?? 0,
      receipt: sr ? { kind: sr.kind, number: sr.numero ? `${sr.serie}-${sr.numero}` : null, status: sr.status } : null,
    }
  })
}
