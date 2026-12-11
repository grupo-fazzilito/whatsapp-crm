import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { marketOf } from '@/lib/workspace/countries'
import { grantCredits, notifyBilling } from './credits'
import { getBillingSettings } from './settings'
import { NEVER_EXPIRES, packQuote, validPackCredits } from './credit-packs'
import { createPaymentSession, getPaymentStatus, mispidiConfig, type MispidiStatus } from './mispidi'

// Venezuela buys prepaid credits with Mispidi: a purchase opens Mispidi's
// payment page; once Mispidi says it is paid (signed webhook, or the status
// read back when the business returns / by the cron) the credits are granted
// (they never expire) and the paid plan gets its days. Settling is idempotent:
// only the first of webhook, return and cron grants anything.

export interface PurchaseView {
  id: string
  credits: number
  amount_cents: number
  currency: string
  plan_days: number
  status: string
  created_at: string
  paid_at: string | null
}

type Dateish = Date | string
const iso = (d: Dateish) => new Date(d).toISOString()
const view = (r: { id: string; credits: number; amount_cents: number; currency: string; plan_days: number; status: string; created_at: Dateish; paid_at: Dateish | null }): PurchaseView => ({
  id: r.id,
  credits: r.credits,
  amount_cents: r.amount_cents,
  currency: r.currency,
  plan_days: r.plan_days,
  status: r.status,
  created_at: iso(r.created_at),
  paid_at: r.paid_at ? iso(r.paid_at) : null,
})

export type StartPurchaseResult =
  | { ok: true; id: string; payment_url: string }
  | { ok: false; error: 'not_found' | 'not_venezuela' | 'invalid_credits' | 'not_configured' | 'gateway'; detail?: string }

/** Opens a Mispidi payment for `rawCredits` (whole thousands). `origin` is the app's public URL. */
export async function startPurchase(workspaceId: string, rawCredits: unknown, userId: string | null, origin: string): Promise<StartPurchaseResult> {
  const ws = await prisma.workspaces.findUnique({ where: { id: workspaceId }, select: { name: true, country: true } })
  if (!ws) return { ok: false, error: 'not_found' }
  if (marketOf(ws.country) !== 'VE') return { ok: false, error: 'not_venezuela' }
  const credits = validPackCredits(rawCredits)
  if (!credits) return { ok: false, error: 'invalid_credits' }
  const cfg = mispidiConfig()
  if (!cfg) return { ok: false, error: 'not_configured' }

  const quote = packQuote(credits, (await getBillingSettings()).venezuela)
  const row = await prisma.credit_purchases.create({
    data: { workspace_id: workspaceId, credits, amount_cents: quote.amount_cents, currency: 'USD', plan_days: quote.plan_days, created_by: userId },
  })
  const back = `${origin}/settings?tab=invoicing&purchase=${row.id}`
  try {
    const session = await createPaymentSession(cfg, {
      amountCents: quote.amount_cents,
      payerLabel: 'Negocio',
      payer: ws.name,
      description: `Whasalia · ${credits.toLocaleString('es-VE')} créditos`,
      successUrl: back,
      failureUrl: `${back}&failed=1`,
      webhookUrl: `${origin}/api/billing/mispidi/webhook`,
    })
    await prisma.credit_purchases.update({ where: { id: row.id }, data: { session_id: session.session_id, payment_url: session.payment_url } })
    return { ok: true, id: row.id, payment_url: session.payment_url }
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    await prisma.credit_purchases.update({ where: { id: row.id }, data: { status: 'failed', last_error: detail.slice(0, 500) } })
    console.error('[mispidi] payment page failed:', detail)
    return { ok: false, error: 'gateway', detail }
  }
}

/**
 * The purchase was paid: grants its credits (never expire), adds its days to
 * the paid plan and tells the admins. Only the first call does it; true then.
 */
export async function settlePurchase(purchaseId: string, bcvRate: number | null = null, now = new Date()): Promise<boolean> {
  const claimed = await prisma.credit_purchases.updateMany({
    where: { id: purchaseId, status: { in: ['pending', 'expired', 'failed'] } },
    data: { status: 'paid', paid_at: now, ...(bcvRate ? { bcv_rate: bcvRate } : {}) },
  })
  if (!claimed.count) return false
  const p = await prisma.credit_purchases.findUniqueOrThrow({ where: { id: purchaseId } })
  const lot = await grantCredits({
    workspaceId: p.workspace_id,
    amount: p.credits,
    source: 'purchase',
    expiresAt: NEVER_EXPIRES,
    note: `Compra de ${p.credits} créditos (Mispidi)`,
    actorId: p.created_by,
  })
  await prisma.credit_purchases.update({ where: { id: p.id }, data: { lot_id: lot } })
  if (p.plan_days > 0) {
    // The days go after what is left of the paid plan, or start now.
    await prisma.$executeRaw`UPDATE public.workspaces
      SET paid_until = GREATEST(COALESCE(paid_until, ${now}::timestamptz), ${now}::timestamptz) + make_interval(days => ${p.plan_days}::int)
      WHERE id = ${p.workspace_id}::uuid`
  }
  await notifyBilling(p.workspace_id, 'paid', p.credits).catch(() => {})
  return true
}

/** Applies what Mispidi says about a purchase. Returns its status now. */
async function apply(purchase: { id: string; status: string }, status: MispidiStatus, bcvRate: number | null): Promise<string> {
  if (status === 'paid') {
    await settlePurchase(purchase.id, bcvRate)
    return 'paid'
  }
  if ((status === 'expired' || status === 'failed') && purchase.status === 'pending') {
    await prisma.credit_purchases.updateMany({ where: { id: purchase.id, status: 'pending' }, data: { status } })
    return status
  }
  return purchase.status
}

/** Reads a pending purchase back from Mispidi (the business came back from the payment page). */
export async function refreshPurchase(workspaceId: string, purchaseId: string): Promise<PurchaseView | null> {
  const row = await prisma.credit_purchases.findFirst({ where: { id: purchaseId, workspace_id: workspaceId } })
  if (!row) return null
  const cfg = mispidiConfig()
  if (row.status === 'pending' && row.session_id && cfg) {
    try {
      const s = await getPaymentStatus(cfg, row.session_id)
      await apply(row, s.status, s.bcvRate)
    } catch (err) {
      console.error('[mispidi] status read failed:', err instanceof Error ? err.message : err)
    }
  }
  return view(await prisma.credit_purchases.findUniqueOrThrow({ where: { id: row.id } }))
}

/** Webhook: a signed notice about a session. Its status is read back before granting anything. */
export async function handleSessionNotice(sessionId: string): Promise<'paid' | 'pending' | 'expired' | 'failed' | 'unknown'> {
  const row = await prisma.credit_purchases.findUnique({ where: { session_id: sessionId } })
  const cfg = mispidiConfig()
  if (!row || !cfg) return 'unknown'
  if (row.status === 'paid') return 'paid'
  const s = await getPaymentStatus(cfg, sessionId)
  return (await apply(row, s.status, s.bcvRate)) as 'paid' | 'pending' | 'expired' | 'failed'
}

/**
 * Billing cron: pending purchases are read back from Mispidi (a missed
 * webhook still credits them); a payment page lasts 20 minutes, so after a
 * day one still pending is expired.
 */
export async function reconcilePurchases(now = new Date()): Promise<{ checked: number; paid: number; expired: number }> {
  const out = { checked: 0, paid: 0, expired: 0 }
  const cfg = mispidiConfig()
  const day = new Date(now.getTime() - 86_400_000)
  const rows = await prisma.credit_purchases.findMany({
    where: { status: 'pending', created_at: { lte: new Date(now.getTime() - 2 * 60_000) } },
    orderBy: { created_at: 'asc' },
    take: 50,
  })
  for (const row of rows) {
    try {
      if (cfg && row.session_id) {
        out.checked += 1
        const s = await getPaymentStatus(cfg, row.session_id)
        const status = await apply(row, s.status, s.bcvRate)
        if (status === 'paid') out.paid += 1
        else if (status === 'pending' && new Date(row.created_at) < day) {
          await prisma.credit_purchases.updateMany({ where: { id: row.id, status: 'pending' }, data: { status: 'expired' } })
          out.expired += 1
        }
      } else if (new Date(row.created_at) < day) {
        await prisma.credit_purchases.updateMany({ where: { id: row.id, status: 'pending' }, data: { status: 'expired' } })
        out.expired += 1
      }
    } catch (err) {
      console.error(`[mispidi] reconcile ${row.id} failed:`, err instanceof Error ? err.message : err)
    }
  }
  return out
}

export async function listPurchases(workspaceId: string, take = 24): Promise<PurchaseView[]> {
  const rows = await prisma.credit_purchases.findMany({ where: { workspace_id: workspaceId, status: { in: ['paid', 'pending'] } }, orderBy: { created_at: 'desc' }, take })
  return rows.map(view)
}
