import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { normalizeRaw } from '@/lib/db/compat'
import { BILLING_LINK, notifyBilling } from './credits'
import { closeOverage } from './overage'
import { addMonth, switchCulqiNow } from './culqi-subscriptions'
import { queueReceipt } from './sunat/receipts'
import { assignedSpecialPlan, getSpecialPlan } from './special-plan-store'
import { UNLIMITED_OVERAGE, type SpecialPlan } from './special-plans'

// Special plans paid by transfer (a contract). They never stop: every month
// the credits are granted and what the month owes (plan + the previous month's
// extra credits) is written down; the admin records each transfer, which
// issues its SUNAT receipt. The admin ends the plan when the contract ends.

const PROVIDER = 'manual'
const ACTIVE = new Set(['active', 'trialing', 'past_due'])
/** Same grace as the card plans' credits. */
const GRACE_MS = 3 * 86_400_000

/** Extra credits closed but not billed yet: they go on this month's due. */
async function takePendingOverage(workspaceId: string, dueId: string): Promise<{ credits: number; cents: number }> {
  const pending = await prisma.subscription_overage_periods.findMany({
    where: { workspace_id: workspaceId, invoice_id: null, amount_cents: { gt: 0 } },
    select: { period_end: true, credits_used: true, amount_cents: true },
  })
  if (!pending.length) return { credits: 0, cents: 0 }
  // The receipt of this due will carry them (its invoice id is known now).
  await prisma.subscription_overage_periods.updateMany({
    where: { workspace_id: workspaceId, period_end: { in: pending.map((p) => p.period_end) }, invoice_id: null },
    data: { invoice_id: invoiceIdOf(dueId) },
  })
  return { credits: pending.reduce((s, p) => s + p.credits_used, 0), cents: pending.reduce((s, p) => s + p.amount_cents, 0) }
}

export const invoiceIdOf = (dueId: string) => `manual_${dueId}`

/**
 * Starts a month of a transfer-paid plan at `start`: the previous plan's
 * credits go away, the plan's are granted until the month ends, and the due
 * (plan + pending extra credits) waits for the admin to record the transfer.
 */
export async function startManualPeriod(workspaceId: string, plan: SpecialPlan, start: Date, now = new Date()): Promise<void> {
  const end = addMonth(start)
  const current = await prisma.token_subscriptions.findUnique({ where: { workspace_id: workspaceId } })
  const fresh = !current || !ACTIVE.has(current.status)
  const data = {
    provider: PROVIDER,
    customer_id: current?.customer_id ?? '',
    tokens: plan.credits,
    price_cents: plan.price_cents,
    currency: 'PEN',
    status: 'active',
    current_period_end: end,
    cancel_at_period_end: false,
    overage_limit: UNLIMITED_OVERAGE,
    renewing_at: null,
    last_error: null,
    updated_at: now,
    special_plan_id: plan.id,
    cancel_requested_at: null,
    ended_at: null,
    end_reason: null,
    ...(fresh ? { started_at: now } : {}),
  }
  await prisma.token_subscriptions.upsert({
    where: { workspace_id: workspaceId },
    create: { workspace_id: workspaceId, subscription_id: `manual_${workspaceId}`, ...data, started_at: now },
    update: data,
  })
  await prisma.workspaces.update({ where: { id: workspaceId }, data: { special_plan_id: plan.id } })

  const due = await prisma.special_plan_dues.create({
    data: { workspace_id: workspaceId, special_plan_id: plan.id, plan_name: plan.name, period_start: start, period_end: end, credits: plan.credits, plan_cents: plan.price_cents },
  })
  const extra = await takePendingOverage(workspaceId, due.id)
  if (extra.credits) await prisma.special_plan_dues.update({ where: { id: due.id }, data: { overage_credits: extra.credits, overage_cents: extra.cents } })

  await prisma.$executeRaw`UPDATE public.credit_lots SET expires_at = NOW() WHERE workspace_id = ${workspaceId}::uuid AND source IN ('subscription', 'overage') AND credits_remaining > 0`
  await prisma.$queryRaw`SELECT public.expire_credit_lots()::text AS n`
  const expires = new Date(end.getTime() + GRACE_MS)
  const why = `special_plan ${plan.name}`
  normalizeRaw(await prisma.$queryRaw`SELECT public.grant_credits(${workspaceId}::uuid, ${plan.credits}::int, 'subscription', ${expires}::timestamptz, ${why}::text)::text AS lot`)
  await notifyBilling(workspaceId, 'paid', plan.credits).catch(() => {})
}

/** Only the extra credits still owed when a transfer-paid plan ends (none: no due). */
async function finalDue(workspaceId: string, plan: SpecialPlan | null, now: Date): Promise<void> {
  const due = await prisma.special_plan_dues.create({
    data: { workspace_id: workspaceId, special_plan_id: plan?.id ?? null, plan_name: plan?.name ?? 'Plan especial', period_start: now, period_end: now, credits: 0, plan_cents: 0 },
  })
  const extra = await takePendingOverage(workspaceId, due.id)
  if (!extra.credits) await prisma.special_plan_dues.delete({ where: { id: due.id } })
  else await prisma.special_plan_dues.update({ where: { id: due.id }, data: { overage_credits: extra.credits, overage_cents: extra.cents } })
}

/**
 * Ends a transfer-paid plan now: the extra credits used are written down to be
 * paid, and the business is on the free plan until it subscribes again.
 */
export async function endManualPlan(workspaceId: string, reason: 'canceled' | 'plan_change', now = new Date()): Promise<boolean> {
  const row = await prisma.token_subscriptions.findUnique({ where: { workspace_id: workspaceId } })
  if (!row || row.provider !== PROVIDER || !ACTIVE.has(row.status)) return false
  await closeOverage(workspaceId, { now, includeCurrent: true })
  await finalDue(workspaceId, await getSpecialPlan(row.special_plan_id), now)
  await prisma.token_subscriptions.updateMany({
    where: { workspace_id: workspaceId },
    data: { status: 'canceled', renewing_at: null, updated_at: now, ended_at: now, end_reason: reason, cancel_at_period_end: false },
  })
  return true
}

const ENDED = {
  es: { title: 'Tu plan especial terminó', body: 'Tu plan por transferencia terminó. Suscríbete al plan en Configuración → Facturación para seguir usando la IA con créditos del mes.' },
  en: { title: 'Your special plan ended', body: 'Your transfer-paid plan ended. Subscribe to the plan in Settings → Billing to keep using the AI with monthly credits.' },
}

async function notifyEnded(workspaceId: string) {
  const [ws, admins] = await Promise.all([
    prisma.workspaces.findUnique({ where: { id: workspaceId }, select: { locale: true } }),
    prisma.workspace_members.findMany({ where: { workspace_id: workspaceId, status: 'active', role: { in: ['owner', 'admin'] } }, select: { user_id: true } }),
  ])
  if (!admins.length) return
  const text = ENDED[ws?.locale === 'en' ? 'en' : 'es']
  await prisma.notifications.createMany({ data: admins.map((a) => ({ workspace_id: workspaceId, user_id: a.user_id, type: 'billing', title: text.title, body: text.body, link: BILLING_LINK })) })
}

/**
 * Billing cron: transfer-paid plans whose month ended start the next one
 * (paid or not: the AI never stops; the admin ends the plan). One moved to a
 * card plan or back to the standard plan ends, and the business subscribes.
 */
export async function renewManualSubscriptions(now = new Date()): Promise<Record<string, number>> {
  const out = { renewed: 0, ended: 0, skipped: 0 }
  const due = await prisma.token_subscriptions.findMany({
    where: { provider: PROVIDER, status: { in: [...ACTIVE] }, current_period_end: { lte: now } },
    select: { workspace_id: true, current_period_end: true },
    take: 50,
  })
  for (const row of due) {
    const claimed = await prisma.token_subscriptions.updateMany({
      where: { workspace_id: row.workspace_id, provider: PROVIDER, OR: [{ renewing_at: null }, { renewing_at: { lt: new Date(now.getTime() - 3_600_000) } }] },
      data: { renewing_at: now },
    })
    if (!claimed.count) {
      out.skipped += 1
      continue
    }
    try {
      const next = await assignedSpecialPlan(row.workspace_id)
      if (next?.payment === 'manual') {
        await closeOverage(row.workspace_id, { now })
        await startManualPeriod(row.workspace_id, next, new Date(row.current_period_end!), now)
        out.renewed += 1
      } else {
        await endManualPlan(row.workspace_id, 'plan_change', now)
        await notifyEnded(row.workspace_id).catch(() => {})
        out.ended += 1
      }
    } catch (err) {
      console.error(`[manual-plan] renewal for ${row.workspace_id} failed:`, err instanceof Error ? err.message : err)
    } finally {
      await prisma.token_subscriptions.updateMany({ where: { workspace_id: row.workspace_id }, data: { renewing_at: null } })
    }
  }
  return out
}

export type PayDueResult = { ok: true; invoice_id: string } | { ok: false; error: 'not_found' | 'already_paid' }

/** The admin received the transfer: the due is paid, it goes in the business's invoices and gets its SUNAT receipt. */
export async function recordManualPayment(dueId: string, actorId: string | null, now = new Date()): Promise<PayDueResult> {
  const due = await prisma.special_plan_dues.findUnique({ where: { id: dueId } })
  if (!due) return { ok: false, error: 'not_found' }
  const claimed = await prisma.special_plan_dues.updateMany({ where: { id: dueId, paid_at: null }, data: { paid_at: now, paid_by: actorId, invoice_id: invoiceIdOf(dueId) } })
  if (!claimed.count) return { ok: false, error: 'already_paid' }
  const first = (await prisma.special_plan_dues.count({ where: { workspace_id: due.workspace_id, created_at: { lt: due.created_at } } })) === 0
  const invoiceId = invoiceIdOf(dueId)
  await prisma.subscription_invoices.create({
    data: {
      invoice_id: invoiceId,
      workspace_id: due.workspace_id,
      reason: due.plan_cents === 0 ? 'final' : first ? 'subscription_create' : 'subscription_cycle',
      tokens: due.credits,
      amount_cents: due.plan_cents + due.overage_cents,
      currency: 'PEN',
      period_start: due.period_start,
      period_end: due.period_end,
    },
  })
  void queueReceipt(invoiceId)
  return { ok: true, invoice_id: invoiceId }
}

export type AssignWhen = 'now' | 'renewal'
export type AssignResult =
  | { ok: true; outcome: 'assigned' | 'started' | 'switched' | 'ended_wait_subscribe' | 'charge_failed' | 'wait_subscribe'; detail?: string | null }
  | { ok: false; error: 'not_found' | 'inactive_plan' }

/**
 * The admin puts a business on a special plan (planId) or back on the
 * standard plan (null), from now or from its next renewal. Card plans need
 * the business's card: with no plan running it subscribes from Billing or the
 * hidden link; a running card plan is charged the new plan now. Transfer plans
 * start right away.
 */
export async function assignPlan(workspaceId: string, planId: string | null, when: AssignWhen, now = new Date()): Promise<AssignResult> {
  const ws = await prisma.workspaces.findUnique({ where: { id: workspaceId }, select: { id: true } })
  if (!ws) return { ok: false, error: 'not_found' }
  const plan = planId ? await getSpecialPlan(planId) : null
  if (planId && !plan) return { ok: false, error: 'not_found' }
  if (plan && !plan.is_active) return { ok: false, error: 'inactive_plan' }

  await prisma.workspaces.update({ where: { id: workspaceId }, data: { special_plan_id: plan?.id ?? null } })
  const sub = await prisma.token_subscriptions.findUnique({ where: { workspace_id: workspaceId } })
  const running = !!sub && ACTIVE.has(sub.status)

  if (!running) {
    if (plan?.payment === 'manual') {
      await startManualPeriod(workspaceId, plan, now, now)
      return { ok: true, outcome: 'started' }
    }
    return { ok: true, outcome: plan ? 'wait_subscribe' : 'assigned' }
  }
  if (when === 'renewal') return { ok: true, outcome: 'assigned' }

  if (sub!.provider === PROVIDER) {
    if (plan?.payment === 'manual') {
      await closeOverage(workspaceId, { now, includeCurrent: true })
      await startManualPeriod(workspaceId, plan, now, now)
      return { ok: true, outcome: 'switched' }
    }
    await endManualPlan(workspaceId, 'plan_change', now)
    return { ok: true, outcome: 'ended_wait_subscribe' }
  }

  // Card plan running.
  if (plan?.payment === 'manual') {
    await closeOverage(workspaceId, { now, includeCurrent: true })
    await startManualPeriod(workspaceId, plan, now, now)
    return { ok: true, outcome: 'switched' }
  }
  const r = await switchCulqiNow(workspaceId, now)
  if (r.outcome === 'renewed') return { ok: true, outcome: 'switched' }
  if (r.outcome === 'skipped') return { ok: true, outcome: 'assigned', detail: r.detail ?? null }
  return { ok: true, outcome: 'charge_failed', detail: r.detail ?? null }
}
