// Special plans (hidden, per client), against a real PostgreSQL.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/billing
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const pg = await pgTest()

describe.skipIf(!pg)('special plans', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const credits = await import('./credits')
  const store = await import('./special-plan-store')
  const manual = await import('./manual-plans')
  const subs = await import('./subscriptions')
  const overage = await import('./overage')
  let ws: Awaited<ReturnType<typeof workspace>>
  let other: Awaited<ReturnType<typeof workspace>>
  const planIds: string[] = []

  const makePlan = async (payment: 'card' | 'manual') => {
    const p = await store.createSpecialPlan({
      name: `Viral test ${payment}`,
      price_cents: 45000,
      credits: 2000,
      step_tokens: 1000,
      step_price_cents: 250,
      action_costs: { comment_reply: 0, reply: 2 },
      payment,
      is_active: true,
      notes: null,
    })
    planIds.push(p.id)
    return p
  }

  beforeAll(async () => {
    ws = await workspace({ name: 'Special plan' })
    other = await workspace({ name: 'Special plan other' })
  })
  afterAll(async () => {
    vi.restoreAllMocks()
    await cleanup(ws)
    await cleanup(other)
    await prisma.special_plans.deleteMany({ where: { id: { in: planIds } } })
    await prisma.$disconnect()
  })

  it('a transfer plan assigned to a free business starts now: credits, its own costs, a due to pay', async () => {
    const plan = await makePlan('manual')
    const before = await credits.creditBalance(ws.workspaceId)
    const r = await manual.assignPlan(ws.workspaceId, plan.id, 'renewal')
    expect(r).toMatchObject({ ok: true, outcome: 'started' })
    expect(await subs.hasActiveSubscription(ws.workspaceId)).toBe(true)
    expect(await credits.creditBalance(ws.workspaceId)).toBe(before + 2000)

    const settings = await store.workspaceBillingSettings(ws.workspaceId)
    expect(settings.action_costs.comment_reply).toBe(0)
    expect(settings.action_costs.reply).toBe(2)
    expect(settings.subscription).toMatchObject({ plan_tokens: 2000, step_tokens: 1000, step_price: 2.5 })
    // Other businesses keep the platform's costs.
    expect((await store.workspaceBillingSettings(other.workspaceId)).action_costs.comment_reply).toBe(0.5)

    // The plan's cost per action is what is charged.
    const left = await credits.spend(ws.workspaceId, 'reply')
    expect(left).toBe(before + 2000 - 2)

    const dues = await prisma.special_plan_dues.findMany({ where: { workspace_id: ws.workspaceId } })
    expect(dues).toHaveLength(1)
    expect(dues[0]).toMatchObject({ plan_cents: 45000, credits: 2000, paid_at: null })

    const paid = await manual.recordManualPayment(dues[0].id, null)
    expect(paid.ok).toBe(true)
    expect(await manual.recordManualPayment(dues[0].id, null)).toEqual({ ok: false, error: 'already_paid' })
    const inv = await prisma.subscription_invoices.findUnique({ where: { invoice_id: manual.invoiceIdOf(dues[0].id) } })
    expect(inv).toMatchObject({ amount_cents: 45000, tokens: 2000, reason: 'subscription_create' })
  })

  it('the AI never stops: extra credits have no limit, and the standard limit cannot be set', async () => {
    const left = await credits.creditBalance(ws.workspaceId)
    await credits.spendCredits({ workspaceId: ws.workspaceId, amount: left, action: 'adjustment' })
    // Far beyond the standard plan's 9,000 default limit.
    for (let i = 0; i < 12; i++) {
      expect(await credits.canSpend(ws.workspaceId, 'reply')).toBe(true)
      await credits.spendCredits({ workspaceId: ws.workspaceId, amount: 1000, action: 'reply', partial: true })
    }
    const usage = await overage.overageUsage(ws.workspaceId)
    expect(usage!.credits).toBeGreaterThanOrEqual(11000)
    expect(usage!.cents).toBe(Math.round((usage!.credits * 250) / 1000)) // S/ 2.50 per 1,000
    expect(await subs.setOverageLimit(ws.workspaceId, 9000)).toEqual({ ok: false, error: 'invalid_limit' })
  })

  it('a month that ends starts the next one with its due (plan + the extra used); back to standard ends it', async () => {
    const sub = await prisma.token_subscriptions.findUniqueOrThrow({ where: { workspace_id: ws.workspaceId } })
    const end = new Date(sub.current_period_end!)
    const out = await manual.renewManualSubscriptions(new Date(end.getTime() + 60_000))
    expect(out.renewed).toBeGreaterThanOrEqual(1)
    const dues = await prisma.special_plan_dues.findMany({ where: { workspace_id: ws.workspaceId }, orderBy: { created_at: 'asc' } })
    expect(dues).toHaveLength(2)
    expect(dues[1].overage_credits).toBeGreaterThanOrEqual(11000)
    expect(new Date(dues[1].period_start).getTime()).toBe(end.getTime())

    // Assigned back to the standard plan from the renewal: the transfer plan ends then.
    expect(await manual.assignPlan(ws.workspaceId, null, 'renewal')).toMatchObject({ ok: true, outcome: 'assigned' })
    const next = await prisma.token_subscriptions.findUniqueOrThrow({ where: { workspace_id: ws.workspaceId } })
    const out2 = await manual.renewManualSubscriptions(new Date(new Date(next.current_period_end!).getTime() + 60_000))
    expect(out2.ended).toBeGreaterThanOrEqual(1)
    expect(await subs.hasActiveSubscription(ws.workspaceId, new Date(new Date(next.current_period_end!).getTime() + 10 * 86_400_000))).toBe(false)
    const ended = await prisma.token_subscriptions.findUniqueOrThrow({ where: { workspace_id: ws.workspaceId } })
    expect(ended).toMatchObject({ status: 'canceled', end_reason: 'plan_change' })
  })

  it('a card plan is reached only by its link, and assigning it to a free business waits for the card', async () => {
    const plan = await makePlan('card')
    expect(await store.planByLink(plan.link_token)).toMatchObject({ id: plan.id })
    expect(await store.planByLink('nope')).toBeNull()
    const regenerated = await store.regenerateLink(plan.id)
    expect(await store.planByLink(plan.link_token)).toBeNull()
    expect(await store.planByLink(regenerated!.link_token)).toMatchObject({ id: plan.id })

    expect(await manual.assignPlan(other.workspaceId, plan.id, 'now')).toMatchObject({ ok: true, outcome: 'wait_subscribe' })
    expect(await subs.hasActiveSubscription(other.workspaceId)).toBe(false)
    expect((await store.assignedSpecialPlan(other.workspaceId))?.id).toBe(plan.id)
    // Not billed with it yet: the platform's costs still apply.
    expect((await store.workspaceBillingSettings(other.workspaceId)).action_costs.comment_reply).toBe(0.5)
  })
})
