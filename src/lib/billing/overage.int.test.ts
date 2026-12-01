// Extra credits for subscribers (Culqi, soles), against a real PostgreSQL.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/billing
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const pg = await pgTest()

describe.skipIf(!pg)('extra credits (prorated overage)', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const credits = await import('./credits')
  const overage = await import('./overage')
  let ws: Awaited<ReturnType<typeof workspace>>
  // Far ahead: other tests run Culqi renewals months ahead, and must not reach this plan.
  const periodEnd = new Date(Date.now() + 400 * 86_400_000)

  const zero = async () => {
    const left = await credits.creditBalance(ws.workspaceId)
    if (left > 0) await credits.spendCredits({ workspaceId: ws.workspaceId, amount: left, action: 'adjustment' })
  }

  beforeAll(async () => {
    ws = await workspace({ name: 'Overage' })
    await zero()
    await prisma.token_subscriptions.create({
      data: {
        workspace_id: ws.workspaceId,
        customer_id: 'cus_overage',
        subscription_id: `sub_overage_${ws.workspaceId}`,
        provider: 'culqi',
        currency: 'PEN',
        tokens: 1000,
        price_cents: 3990,
        status: 'active',
        current_period_end: periodEnd,
        overage_limit: 2000,
      },
    })
  })
  afterAll(async () => {
    vi.restoreAllMocks()
    await cleanup(ws)
    await prisma.$disconnect()
  })

  it('a subscriber out of credits keeps going with extra credits, up to its limit', async () => {
    expect(await credits.canSpend(ws.workspaceId, 'reply')).toBe(true)
    expect(await credits.creditBalance(ws.workspaceId)).toBe(1000) // one lot of 1,000 handed out
    // Use 1,150 extra credits in all: the second lot is only the 1,000 left under the 2,000 limit.
    await credits.spendCredits({ workspaceId: ws.workspaceId, amount: 1000, action: 'reply' })
    expect(await credits.spend(ws.workspaceId, 'reply', { times: 150 })).toBe(850)
    expect(await overage.overageUsage(ws.workspaceId)).toMatchObject({ limit: 2000, credits: 1150, cents: 1714 }) // 1,150 × S/ 14.90 / 1,000

    await credits.spendCredits({ workspaceId: ws.workspaceId, amount: 850, action: 'reply' })
    expect(await credits.canSpend(ws.workspaceId, 'reply')).toBe(false) // at the 2,000 limit: paused
    const n = await prisma.notifications.count({ where: { workspace_id: ws.workspaceId, title: 'Estás usando créditos adicionales' } })
    expect(n).toBeGreaterThan(0)
  })

  it('a higher limit lets the AI continue the same month', async () => {
    await prisma.token_subscriptions.update({ where: { workspace_id: ws.workspaceId }, data: { overage_limit: 3000 } })
    expect(await credits.canSpend(ws.workspaceId, 'reply')).toBe(true)
    await credits.spendCredits({ workspaceId: ws.workspaceId, amount: 100, action: 'reply' })
    expect(await overage.overageUsage(ws.workspaceId)).toMatchObject({ credits: 2100, cents: 3129 })
  })

  it('closing the month records only what was used, prorated, once; the rest expires', async () => {
    const now = new Date(periodEnd.getTime() + 60_000)
    expect(await overage.closeOverage(ws.workspaceId, { now })).toBe(3129)
    expect(await overage.closeOverage(ws.workspaceId, { now })).toBe(0) // already closed
    // The 900 unused extra credits are gone, not billed; the Culqi renewal collects the rest.
    expect(await credits.creditBalance(ws.workspaceId)).toBe(0)
    const period = await prisma.subscription_overage_periods.findFirstOrThrow({ where: { workspace_id: ws.workspaceId } })
    expect(period).toMatchObject({ credits_used: 2100, amount_cents: 3129 })
  })

  it('without a subscription there are no extra credits', async () => {
    await prisma.token_subscriptions.update({ where: { workspace_id: ws.workspaceId }, data: { status: 'canceled' } })
    expect(await credits.canSpend(ws.workspaceId, 'reply')).toBe(false)
    expect(await overage.overageRoom(ws.workspaceId)).toBe(false)
  })
})
