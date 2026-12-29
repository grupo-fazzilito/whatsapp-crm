import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { normalizeRaw } from '@/lib/db/compat'
import { getBillingSettings } from './settings'
import { notifyBilling } from './credits'
import { closeOverage } from './overage'
import { cardLabel, chargeCard, createCard, createCustomer, culqiConfig, CulqiError, culqiKeys, culqiModeOf, needs3DS, type CulqiCard, type CulqiConfig, type CulqiMode, type Culqi3DSResult } from './culqi'
import { defaultOverageLimit, planCents, validOverageLimit, type SubscriptionPricing } from './subscription-pricing'
import { queueReceipt } from './sunat/receipts'
import { assignedSpecialPlan, planByLink } from './special-plan-store'
import { specialPricing, UNLIMITED_OVERAGE, type SpecialPlan } from './special-plans'
import { startManualPeriod } from './manual-plans'

// The credit plan charged with Culqi (Peru, soles). Culqi Checkout turns the
// card into a token in the browser; we charge the token (the first month,
// customer present: when the bank asks for 3D Secure the browser runs
// Culqi3DS and the charge is sent again with its result), then save it as a
// card on a Culqi customer. Every month a cron charges the saved card the
// plan plus the previous month's extra credits in one charge. A failed
// renewal (a 3D Secure request included: nobody is there to answer it) is
// retried once a day and the business can pay it with "Pay now" (token +
// 3D Secure); after the grace days the plan ends and it is back on the free plan.

const PROVIDER = 'culqi'
const ACTIVE = new Set(['active', 'trialing', 'past_due'])
/** Same grace as the plan's credits. */
const GRACE_MS = 3 * 86_400_000
/** A failed renewal is tried again after this long. */
const RETRY_MS = 20 * 3_600_000

export type CulqiSubscribeError =
  | 'gateway_not_configured'
  | 'already_subscribed'
  | 'billing_profile_incomplete'
  | 'invalid_limit'
  | 'invalid_token'
  | 'payment_failed'
  | 'gateway_error'
  | 'not_subscribed'
  | 'needs_3ds'
  | 'invalid_plan'
  | 'manual_plan'

/** On 'needs_3ds', `amountCents` is what the browser shows in Culqi3DS before sending the same request with the result. */
type Result<T = object> = ({ ok: true } & T) | { ok: false; error: CulqiSubscribeError; detail?: string | null; amountCents?: number }

/** The browser's part of a card payment: its Culqi3DS device id and, on the second try, the 3D Secure result. */
export interface CardPresent {
  deviceId?: string | null
  authentication3DS?: Culqi3DSResult | null
}

/**
 * The keys a business pays with when it subscribes: test when the admin marked
 * it as «Culqi sandbox», else the platform's (live once its keys are set).
 */
export async function culqiConfigFor(workspaceId: string): Promise<CulqiConfig | null> {
  const ws = await prisma.workspaces.findUnique({ where: { id: workspaceId }, select: { culqi_sandbox: true } })
  return culqiConfig(ws?.culqi_sandbox ? 'test' : null)
}

/** The keys of a subscription: always the mode its Culqi customer was made in, so its renewals never switch. */
function subscriptionConfig(customerId: string | null | undefined): CulqiConfig | null {
  return culqiConfig(culqiModeOf(customerId))
}

/** For Culqi Checkout in the browser: the active plan's mode (a new card, «Pay now»), else the business's. */
export async function culqiCheckout(workspaceId: string): Promise<{ mode: CulqiMode; publicKey: string } | null> {
  const row = await prisma.token_subscriptions.findUnique({ where: { workspace_id: workspaceId }, select: { provider: true, status: true, customer_id: true } })
  const cfg = row && row.provider === PROVIDER && ACTIVE.has(row.status) ? subscriptionConfig(row.customer_id) : await culqiConfigFor(workspaceId)
  return cfg ? { mode: cfg.mode, publicKey: cfg.publicKey } : null
}

async function planPricing(): Promise<SubscriptionPricing> {
  return (await getBillingSettings()).subscription
}

/** The same calendar day next month (the 31st becomes the last day of a shorter month). */
export function addMonth(d: Date): Date {
  const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()))
  const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate()
  next.setUTCDate(Math.min(d.getUTCDate(), last))
  return next
}

function failure(err: unknown): { error: CulqiSubscribeError; detail: string | null } {
  if (err instanceof CulqiError) {
    if (err.code === 'needs_3ds') return { error: 'payment_failed', detail: err.userMessage ?? 'Tu banco no autorizó el pago.' }
    const declined = err.type === 'card_error' || err.status === 402
    if (err.code === 'invalid_token') return { error: 'invalid_token', detail: null }
    return { error: declined ? 'payment_failed' : 'gateway_error', detail: err.userMessage ?? err.message }
  }
  return { error: 'gateway_error', detail: null }
}

/**
 * The month's credits: the previous ones (plan and extra) expire, the plan's
 * quota is granted until the period end, and the charge goes in the history.
 */
async function applyPaidMonth(input: {
  workspaceId: string
  chargeId: string
  reason: 'subscription_create' | 'subscription_cycle'
  tokens: number
  amountCents: number
  periodStart: Date
  periodEnd: Date
}) {
  const { workspaceId } = input
  await prisma.subscription_invoices.create({
    data: {
      invoice_id: input.chargeId,
      workspace_id: workspaceId,
      reason: input.reason,
      tokens: input.tokens,
      amount_cents: input.amountCents,
      currency: 'PEN',
      period_start: input.periodStart,
      period_end: input.periodEnd,
    },
  })
  // SUNAT boleta / factura (when it is on): issued in the background, the cron retries.
  void queueReceipt(input.chargeId)
  await prisma.$executeRaw`UPDATE public.credit_lots SET expires_at = NOW() WHERE workspace_id = ${workspaceId}::uuid AND source IN ('subscription', 'overage') AND credits_remaining > 0`
  await prisma.$queryRaw`SELECT public.expire_credit_lots()::text AS n`
  const expires = new Date(input.periodEnd.getTime() + GRACE_MS)
  const why = `${input.reason} ${input.chargeId}`
  normalizeRaw(await prisma.$queryRaw`SELECT public.grant_credits(${workspaceId}::uuid, ${input.tokens}::int, 'subscription', ${expires}::timestamptz, ${why}::text)::text AS lot`)
  await notifyBilling(workspaceId, 'paid', input.tokens).catch(() => {})
}

/** The business's data Culqi needs, or null when the billing details are incomplete. */
async function payer(workspaceId: string) {
  const a = await prisma.billing_accounts.findUnique({
    where: { workspace_id: workspaceId },
    select: { legal_name: true, email: true, address: true, city: true, phone: true },
  })
  if (!a?.legal_name || !a.email || !a.address || !a.city || !a.phone) return null
  const parts = a.legal_name.trim().split(/\s+/)
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' ') || parts[0],
    email: a.email,
    address: a.address,
    city: a.city,
    phone: a.phone,
  }
}

/** Saves a token already charged as the plan's card; null (logged) if Culqi refuses: the renewal then asks for a card. */
async function saveCard(cfg: CulqiConfig, customerId: string, tokenId: string): Promise<CulqiCard | null> {
  try {
    return await createCard(cfg, customerId, tokenId)
  } catch (err) {
    console.error('[culqi] card not saved:', err instanceof Error ? err.message : err)
    return null
  }
}

/**
 * Subscribe with a card token from Culqi Checkout: charge the first month
 * (3D Secure when the bank asks: 'needs_3ds', then the same call with its
 * result), save the card and give the credits. Also for a business whose plan ended.
 */
export async function subscribeCulqi(input: { workspaceId: string; tokenId: unknown; overageLimit?: unknown; planToken?: unknown } & CardPresent): Promise<Result> {
  const cfg = await culqiConfigFor(input.workspaceId)
  if (!cfg) return { ok: false, error: 'gateway_not_configured' }
  if (typeof input.tokenId !== 'string' || !/^tkn_(test|live)_[A-Za-z0-9]+$/.test(input.tokenId) || culqiModeOf(input.tokenId) !== cfg.mode) return { ok: false, error: 'invalid_token' }
  // A special plan: from its hidden link, or the one the admin assigned to this business.
  let special: SpecialPlan | null = null
  if (input.planToken !== undefined && input.planToken !== null) {
    special = await planByLink(input.planToken)
    if (!special) return { ok: false, error: 'invalid_plan' }
  } else {
    special = await assignedSpecialPlan(input.workspaceId)
    if (special?.payment === 'manual') return { ok: false, error: 'manual_plan' }
  }
  const pricing = special ? specialPricing(special) : await planPricing()
  const overageLimit = special
    ? UNLIMITED_OVERAGE
    : input.overageLimit === undefined || input.overageLimit === null
      ? defaultOverageLimit(pricing)
      : validOverageLimit(input.overageLimit, pricing)
  if (!overageLimit) return { ok: false, error: 'invalid_limit' }
  const current = await prisma.token_subscriptions.findUnique({ where: { workspace_id: input.workspaceId } })
  if (current && ACTIVE.has(current.status)) return { ok: false, error: 'already_subscribed' }
  const who = await payer(input.workspaceId)
  if (!who) return { ok: false, error: 'billing_profile_incomplete' }

  // The Culqi customer is reused only in the same mode (a sandbox customer doesn't exist with the live keys).
  let customerId = current?.provider === PROVIDER && culqiModeOf(current.customer_id) === cfg.mode ? current.customer_id : null
  try {
    if (!customerId) customerId = (await createCustomer(cfg, who)).id
  } catch (err) {
    console.error('[culqi] customer failed:', err instanceof Error ? err.message : err)
    return { ok: false, ...failure(err) }
  }

  const tokens = pricing.plan_tokens
  const priceCents = special ? special.price_cents : planCents(pricing)
  let charge
  try {
    charge = await chargeCard(cfg, {
      sourceId: input.tokenId,
      amountCents: priceCents,
      currency: 'PEN',
      email: who.email,
      description: special ? `Whasalia - ${special.name}` : `Whasalia - plan ${tokens} creditos`,
      metadata: { workspace_id: input.workspaceId, kind: 'subscription_create' },
      payer: who,
      deviceId: input.deviceId,
      authentication3DS: input.authentication3DS,
    })
  } catch (err) {
    // The bank wants the cardholder: the browser authenticates and sends the same request again.
    if (needs3DS(err) && !input.authentication3DS) return { ok: false, error: 'needs_3ds', amountCents: priceCents }
    console.error('[culqi] first charge failed:', err instanceof Error ? err.message : err)
    return { ok: false, ...failure(err) }
  }
  const card = await saveCard(cfg, customerId, input.tokenId)

  const now = new Date()
  const periodEnd = addMonth(now)
  const data = {
    provider: PROVIDER,
    customer_id: customerId,
    subscription_id: `culqi_${input.workspaceId}`,
    tokens,
    price_cents: priceCents,
    currency: 'PEN',
    status: 'active',
    current_period_end: periodEnd,
    cancel_at_period_end: false,
    overage_limit: overageLimit,
    card_id: card?.id ?? null,
    card_label: card ? cardLabel(card) : null,
    renewing_at: null,
    last_error: null,
    updated_at: now,
    started_at: now,
    cancel_requested_at: null,
    ended_at: null,
    end_reason: null,
    special_plan_id: special?.id ?? null,
  }
  await prisma.token_subscriptions.upsert({ where: { workspace_id: input.workspaceId }, create: { workspace_id: input.workspaceId, ...data }, update: data })
  // Subscribed through the link: the plan stays assigned for its renewals.
  if (special) await prisma.workspaces.update({ where: { id: input.workspaceId }, data: { special_plan_id: special.id } })
  await applyPaidMonth({ workspaceId: input.workspaceId, chargeId: charge.id, reason: 'subscription_create', tokens, amountCents: priceCents, periodStart: now, periodEnd })
  return { ok: true }
}

/**
 * A new card for the plan. When the last renewal failed ("Pay now"), the new
 * card pays it right away (3D Secure when the bank asks, as when subscribing)
 * and is saved once paid.
 */
export async function updateCulqiCard(workspaceId: string, tokenId: unknown, now = new Date(), present: CardPresent = {}): Promise<Result<{ renewed: boolean }>> {
  if (typeof tokenId !== 'string' || !/^tkn_(test|live)_[A-Za-z0-9]+$/.test(tokenId)) return { ok: false, error: 'invalid_token' }
  const row = await prisma.token_subscriptions.findUnique({ where: { workspace_id: workspaceId } })
  if (!row || row.provider !== PROVIDER || !ACTIVE.has(row.status)) return { ok: false, error: 'not_subscribed' }
  const cfg = subscriptionConfig(row.customer_id)
  if (!cfg) return { ok: false, error: 'gateway_not_configured' }
  if (culqiModeOf(tokenId) !== cfg.mode) return { ok: false, error: 'invalid_token' }
  if (row.status !== 'past_due') {
    let card
    try {
      card = await createCard(cfg, row.customer_id, tokenId)
    } catch (err) {
      return { ok: false, ...failure(err) }
    }
    await prisma.token_subscriptions.updateMany({ where: { workspace_id: workspaceId }, data: { card_id: card.id, card_label: cardLabel(card), updated_at: now } })
    return { ok: true, renewed: false }
  }
  // Paying now: no waiting for the daily retry (unless a charge started in the last minutes is still running).
  await prisma.token_subscriptions.updateMany({ where: { workspace_id: workspaceId, renewing_at: { lt: new Date(now.getTime() - 5 * 60_000) } }, data: { renewing_at: null } })
  const out = await renewOne(workspaceId, now, { tokenId, ...present })
  if (out.outcome === 'renewed' || out.outcome === 'ended') return { ok: true, renewed: true }
  if (out.outcome === 'needs_3ds') return { ok: false, error: 'needs_3ds', amountCents: out.amountCents }
  return { ok: false, error: 'payment_failed', detail: out.detail ?? null }
}

/** Cancel at the end of the month (the extra credits used are charged then), or undo it. */
export async function setCulqiCancel(workspaceId: string, cancel: boolean): Promise<Result> {
  const done = await prisma.token_subscriptions.updateMany({
    where: { workspace_id: workspaceId, provider: PROVIDER, status: { in: [...ACTIVE] } },
    data: { cancel_at_period_end: cancel, cancel_requested_at: cancel ? new Date() : null, updated_at: new Date() },
  })
  return done.count ? { ok: true } : { ok: false, error: 'not_subscribed' }
}

/** «Pagar ahora» and subscribing again live in Ajustes → Facturación («Tu plan y facturación»). */
const PLAN_LINK = '/settings?tab=invoicing'

const NOTICE = {
  es: {
    failed: (date: string) => ({
      title: 'No pudimos cobrar tu plan',
      body: `Tu tarjeta rechazó el cobro del plan. Lo intentaremos de nuevo cada día; entra a Ajustes → Facturación y usa «Pagar ahora» antes del ${date} para no perder el plan.`,
    }),
    ended: () => ({ title: 'Tu plan terminó', body: 'No pudimos cobrar el plan y volviste al plan gratis (1 cuenta por servicio). Suscríbete de nuevo cuando quieras.' }),
  },
  en: {
    failed: (date: string) => ({
      title: "We couldn't charge your plan",
      body: `Your card declined the plan's charge. We'll retry every day; use "Pay now" in Settings → Billing before ${date} to keep the plan.`,
    }),
    ended: () => ({ title: 'Your plan ended', body: "We couldn't charge the plan and you're back on the free plan (1 account per service). Subscribe again anytime." }),
  },
}

async function notify(workspaceId: string, kind: 'failed' | 'ended', graceEnd: Date) {
  const [ws, admins] = await Promise.all([
    prisma.workspaces.findUnique({ where: { id: workspaceId }, select: { locale: true } }),
    prisma.workspace_members.findMany({ where: { workspace_id: workspaceId, status: 'active', role: { in: ['owner', 'admin'] } }, select: { user_id: true } }),
  ])
  if (!admins.length) return
  const lang = ws?.locale === 'en' ? 'en' : 'es'
  const date = new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-PE', { dateStyle: 'long', timeZone: 'America/Lima' }).format(graceEnd)
  const text = NOTICE[lang][kind](date)
  await prisma.notifications.createMany({
    data: admins.map((a) => ({ workspace_id: workspaceId, user_id: a.user_id, type: 'billing', title: text.title, body: text.body, link: PLAN_LINK })),
  })
}

type Renewal = { outcome: 'renewed' | 'ended' | 'failed' | 'skipped' | 'needs_3ds'; amountCents?: number; detail?: string | null }

/** Stored on the plan and shown when the bank wants the cardholder on a renewal nobody is there for. */
const NEEDS_3DS_ERROR = 'Tu banco pide verificar este pago (3D Secure). Paga ahora con tu tarjeta para no perder el plan.'

/**
 * Renews one plan whose month ended: closes the extra credits, charges plan +
 * extra in one charge and starts the next month; or, when it was canceled,
 * charges only the extra and ends it. `present` = the cardholder paying now
 * with a new card token ("Pay now"): 3D Secure can be asked, and the card is
 * saved once paid. Returns what happened.
 */
async function renewOne(workspaceId: string, now: Date, present?: { tokenId: string } & CardPresent, opts: { closeAll?: boolean } = {}): Promise<Renewal> {
  // Claim it: two cron runs (or a card update) never charge twice; a failure waits RETRY_MS.
  const claimed = await prisma.token_subscriptions.updateMany({
    where: { workspace_id: workspaceId, provider: PROVIDER, OR: [{ renewing_at: null }, { renewing_at: { lt: new Date(now.getTime() - RETRY_MS) } }] },
    data: { renewing_at: now },
  })
  if (!claimed.count) return { outcome: 'skipped' }
  const row = await prisma.token_subscriptions.findUniqueOrThrow({ where: { workspace_id: workspaceId } })
  const release = () => prisma.token_subscriptions.updateMany({ where: { workspace_id: workspaceId }, data: { renewing_at: null } })
  if (!row.current_period_end || !ACTIVE.has(row.status)) return { outcome: 'skipped' }
  // Its own mode's keys (a sandbox plan renews in sandbox); missing keys: tried again later.
  const cfg = subscriptionConfig(row.customer_id)
  if (!cfg) {
    await release()
    return { outcome: 'skipped', detail: 'gateway_not_configured' }
  }
  const periodEnd = new Date(row.current_period_end)
  if (periodEnd.getTime() > now.getTime()) {
    await release()
    return { outcome: 'skipped' }
  }

  // The plan of the next month: the one assigned to the business (a special plan), or the standard one.
  const next = await assignedSpecialPlan(workspaceId)
  // Moving to a transfer-paid plan: the card pays only the extra credits, then the plan goes on by transfer.
  const toManual = next?.payment === 'manual' && !row.cancel_at_period_end
  // The extra credits of the month(s) that ended, not charged yet.
  await closeOverage(workspaceId, { now, includeCurrent: row.cancel_at_period_end || toManual || opts.closeAll })
  const pending = await prisma.subscription_overage_periods.findMany({
    where: { workspace_id: workspaceId, invoice_id: null, amount_cents: { gt: 0 } },
    select: { period_end: true, credits_used: true, amount_cents: true },
  })
  const extraCents = pending.reduce((s, p) => s + p.amount_cents, 0)
  const extraCredits = pending.reduce((s, p) => s + p.credits_used, 0)
  const standard = (await getBillingSettings()).subscription
  // A plan that now gives more credits (e.g. 1,000 → 2,000) applies to
  // subscribers from their next month, at the price they pay; a special plan
  // has its own; back from a special plan, the standard plan's current price.
  const nextPlan = next
    ? { tokens: next.credits, cents: next.price_cents, limit: UNLIMITED_OVERAGE, special: next.id }
    : row.special_plan_id
      ? { tokens: standard.plan_tokens, cents: Math.round(standard.base_price * 100), limit: defaultOverageLimit(standard), special: null }
      : { tokens: Math.max(row.tokens, standard.plan_tokens), cents: row.price_cents, limit: row.overage_limit, special: null }
  const planCents = row.cancel_at_period_end || toManual ? 0 : nextPlan.cents
  const total = planCents + extraCents
  const who = await payer(workspaceId)
  const email = who?.email ?? 'facturacion@whasalia.com'

  let chargeId: string | null = null
  if (total > 0) {
    try {
      const sourceId = present?.tokenId ?? row.card_id
      if (!sourceId) throw new CulqiError('No saved card', 400, 'card_error', 'no_card', null, 'No hay una tarjeta guardada.')
      const charge = await chargeCard(cfg, {
        sourceId,
        amountCents: total,
        currency: 'PEN',
        email,
        description: planCents ? `Whasalia - ${next ? next.name : 'plan'}${extraCredits ? ` + ${extraCredits} creditos adicionales` : ''}` : `Whasalia - ${extraCredits} creditos adicionales`,
        metadata: { workspace_id: workspaceId, kind: planCents ? 'subscription_cycle' : 'final', extra_credits: String(extraCredits) },
        payer: who,
        deviceId: present?.deviceId,
        authentication3DS: present?.authentication3DS,
      })
      chargeId = charge.id
    } catch (err) {
      // The cardholder is here: authenticate in the browser and try again (nothing changes meanwhile).
      if (present && needs3DS(err) && !present.authentication3DS) {
        await release()
        return { outcome: 'needs_3ds', amountCents: total }
      }
      const graceEnd = new Date(periodEnd.getTime() + GRACE_MS)
      const msg = needs3DS(err) && !present ? NEEDS_3DS_ERROR : err instanceof Error ? err.message : String(err)
      console.error(`[culqi] renewal for ${workspaceId} failed:`, err instanceof Error ? err.message : err)
      const over = now.getTime() >= graceEnd.getTime()
      // Canceled plans don't get retries for the extra: they end now.
      const ends = over || row.cancel_at_period_end
      await prisma.token_subscriptions.updateMany({
        where: { workspace_id: workspaceId },
        data: {
          status: ends ? 'canceled' : 'past_due',
          last_error: msg.slice(0, 300),
          updated_at: now,
          ...(ends ? { renewing_at: null, ended_at: now, end_reason: row.cancel_at_period_end ? 'canceled' : 'payment_failed' } : {}),
        },
      })
      if (ends && !row.cancel_at_period_end) await notify(workspaceId, 'ended', graceEnd).catch(() => {})
      else if (row.status !== 'past_due' && !ends) await notify(workspaceId, 'failed', graceEnd).catch(() => {})
      return { outcome: ends ? 'ended' : 'failed', detail: err instanceof CulqiError ? (err.userMessage ?? err.message) : null }
    }
    if (pending.length) {
      await prisma.subscription_overage_periods.updateMany({
        where: { workspace_id: workspaceId, period_end: { in: pending.map((p) => p.period_end) } },
        data: { invoice_id: chargeId },
      })
    }
  }
  // Paid with a new card: it becomes the plan's card.
  if (present) {
    const card = await saveCard(cfg, row.customer_id, present.tokenId)
    if (card) await prisma.token_subscriptions.updateMany({ where: { workspace_id: workspaceId }, data: { card_id: card.id, card_label: cardLabel(card) } })
  }

  if (toManual) {
    if (chargeId) {
      await prisma.subscription_invoices.create({
        data: { invoice_id: chargeId, workspace_id: workspaceId, reason: 'final', tokens: 0, amount_cents: total, currency: 'PEN', period_start: periodEnd, period_end: periodEnd },
      })
      void queueReceipt(chargeId)
    }
    await startManualPeriod(workspaceId, next!, periodEnd.getTime() > now.getTime() ? periodEnd : now, now)
    return { outcome: 'renewed' }
  }

  if (row.cancel_at_period_end) {
    if (chargeId) {
      await prisma.subscription_invoices.create({
        data: { invoice_id: chargeId, workspace_id: workspaceId, reason: 'final', tokens: 0, amount_cents: total, currency: 'PEN', period_start: periodEnd, period_end: periodEnd },
      })
      void queueReceipt(chargeId)
    }
    await prisma.token_subscriptions.updateMany({ where: { workspace_id: workspaceId }, data: { status: 'canceled', renewing_at: null, last_error: null, updated_at: now, ended_at: now, end_reason: 'canceled' } })
    return { outcome: 'ended' }
  }

  const nextEnd = addMonth(periodEnd)
  const planTokens = nextPlan.tokens
  await prisma.token_subscriptions.updateMany({
    where: { workspace_id: workspaceId },
    data: {
      status: 'active',
      current_period_end: nextEnd,
      renewing_at: null,
      last_error: null,
      updated_at: now,
      tokens: planTokens,
      price_cents: nextPlan.cents,
      overage_limit: nextPlan.limit,
      special_plan_id: nextPlan.special,
    },
  })
  await applyPaidMonth({ workspaceId, chargeId: chargeId!, reason: 'subscription_cycle', tokens: planTokens, amountCents: total, periodStart: periodEnd, periodEnd: nextEnd })
  return { outcome: 'renewed' }
}

/**
 * The admin moved a card-paid business to another plan "now": its month ends
 * here, the extra credits used so far are closed, and the saved card is
 * charged the new plan plus that extra (a failed charge follows the usual
 * retries and «Pay now»). Unused credits of the old plan go away.
 */
export async function switchCulqiNow(workspaceId: string, now = new Date()): Promise<Renewal> {
  const done = await prisma.token_subscriptions.updateMany({
    where: { workspace_id: workspaceId, provider: PROVIDER, status: { in: [...ACTIVE] }, cancel_at_period_end: false },
    data: { current_period_end: now, renewing_at: null },
  })
  if (!done.count) return { outcome: 'skipped' }
  return renewOne(workspaceId, now, undefined, { closeAll: true })
}

/** Billing cron: every Culqi plan whose month ended. */
export async function renewCulqiSubscriptions(now = new Date()): Promise<Record<string, number>> {
  const out: Record<string, number> = { renewed: 0, ended: 0, failed: 0, skipped: 0, needs_3ds: 0 }
  if (!Object.keys(culqiKeys()).length) return out
  const due = await prisma.token_subscriptions.findMany({
    // A business waiting to be deleted with its owner's account is never charged (renewed if the deletion is cancelled).
    where: { provider: PROVIDER, status: { in: [...ACTIVE] }, current_period_end: { lte: now }, workspaces: { deletion_pending_until: null } },
    select: { workspace_id: true },
    take: 50,
  })
  for (const { workspace_id } of due) {
    try {
      out[(await renewOne(workspace_id, now)).outcome] += 1
    } catch (err) {
      // The claim stays: a charge may have gone through, so it is not retried before RETRY_MS (check Culqi's panel).
      console.error(`[culqi] renewal for ${workspace_id} crashed:`, err instanceof Error ? err.message : err)
    }
  }
  return out
}
