// Free credits renewed every month, against a real PostgreSQL:
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/billing/free-monthly.int.test.ts
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const pg = await pgTest()

describe.skipIf(!pg)('free monthly credits on PostgreSQL', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const { renewFreeCredits } = await import('./free-monthly')
  const { creditBalance } = await import('./credits')
  const { getBillingSettings } = await import('./settings')
  let free: Awaited<ReturnType<typeof workspace>>
  let paid: Awaited<ReturnType<typeof workspace>>
  let abuse: Awaited<ReturnType<typeof workspace>>
  let amount = 0
  const DAY = 86_400_000
  const created = new Date(Date.now() - 40 * DAY)

  /** Moves a business's signup (and its gift) 40 days back and spends part of the gift. */
  async function backdate(id: string) {
    await prisma.workspaces.update({ where: { id }, data: { created_at: created } })
    await prisma.credit_lots.updateMany({ where: { workspace_id: id, source: 'welcome' }, data: { created_at: created, credits_remaining: 7 } })
  }

  beforeAll(async () => {
    amount = (await getBillingSettings()).welcome_credits
    free = await workspace({ name: 'Free monthly' })
    paid = await workspace({ name: 'Paid monthly' })
    abuse = await workspace({ name: 'Abuse monthly' })
    for (const w of [free, paid, abuse]) await backdate(w.workspaceId)
    await prisma.workspaces.update({ where: { id: paid.workspaceId }, data: { paid_until: new Date(Date.now() + 10 * DAY) } })
    await prisma.workspaces.update({ where: { id: abuse.workspaceId }, data: { abuse_notice_at: new Date() } })
  })
  afterAll(async () => {
    await cleanup(free, paid, abuse)
    await prisma.$disconnect()
  })

  it('the signup gift lasts one month', async () => {
    const w = await workspace({ name: 'Fresh monthly' })
    try {
      const lot = await prisma.credit_lots.findFirstOrThrow({ where: { workspace_id: w.workspaceId, source: 'welcome' } })
      const days = (new Date(lot.expires_at).getTime() - Date.now()) / DAY
      expect(days).toBeGreaterThan(27)
      expect(days).toBeLessThan(32)
    } finally {
      await cleanup(w)
    }
  })

  it('resets a free business to the monthly amount, once a month', async () => {
    if (amount <= 0) return
    expect(await creditBalance(free.workspaceId)).toBe(7)
    await renewFreeCredits()
    expect(await creditBalance(free.workspaceId)).toBe(amount)
    const lots = await prisma.credit_lots.findMany({ where: { workspace_id: free.workspaceId, source: 'welcome' }, orderBy: { created_at: 'asc' } })
    expect(lots).toHaveLength(2)
    expect(lots[0].credits_remaining).toBe(0)
    // Ends on the next anniversary: day 40 of 2 months → about 21 days left.
    const left = (new Date(lots[1].expires_at).getTime() - Date.now()) / DAY
    expect(left).toBeGreaterThan(15)
    expect(left).toBeLessThan(25)
    const expiry = await prisma.credit_ledger.findFirst({ where: { workspace_id: free.workspaceId, kind: 'expiry', lot_id: lots[0].id } })
    expect(Number(expiry?.credits)).toBe(-7)

    await renewFreeCredits()
    expect(await prisma.credit_lots.count({ where: { workspace_id: free.workspaceId, source: 'welcome' } })).toBe(2)
  })

  it('skips paid businesses and those flagged for abuse', async () => {
    await renewFreeCredits()
    expect(await creditBalance(paid.workspaceId)).toBe(7)
    expect(await creditBalance(abuse.workspaceId)).toBe(7)
  })
})
