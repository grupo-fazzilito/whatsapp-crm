// Marian's price: 1 credit per question on the free plan, free with a paid plan.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/assistant/billing
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const pg = await pgTest()

describe.skipIf(!pg)('assistant billing', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const credits = await import('@/lib/billing/credits')
  const { assistantMayAsk, chargeAssistantQuestion } = await import('./billing')
  let free: Awaited<ReturnType<typeof workspace>>
  let paid: Awaited<ReturnType<typeof workspace>>

  beforeAll(async () => {
    free = await workspace({ name: 'Marian free' })
    paid = await workspace({ name: 'Marian paid' })
    await prisma.token_subscriptions.create({
      data: { workspace_id: paid.workspaceId, customer_id: 'cus_marian', subscription_id: `sub_marian_${paid.workspaceId}`, tokens: 1000, price_cents: 990, status: 'active', current_period_end: new Date(Date.now() + 20 * 86_400_000) },
    })
  })
  afterAll(async () => {
    await cleanup(free)
    await cleanup(paid)
    await prisma.$disconnect()
  })

  it('charges 1 credit per question on the free plan, and refuses without credits', async () => {
    const left = await credits.creditBalance(free.workspaceId)
    if (left > 0) await credits.spendCredits({ workspaceId: free.workspaceId, amount: left, action: 'adjustment' })
    await credits.grantCredits({ workspaceId: free.workspaceId, amount: 2, source: 'grant', expiresAt: new Date(Date.now() + 86_400_000) })
    const may = await assistantMayAsk(free.workspaceId)
    expect(may).toEqual({ ok: true, free: false })
    await chargeAssistantQuestion(free.workspaceId, false)
    expect(await credits.creditBalance(free.workspaceId)).toBe(1)
    await chargeAssistantQuestion(free.workspaceId, false)
    expect(await assistantMayAsk(free.workspaceId)).toEqual({ ok: false })
  })

  it('is free with a paid plan', async () => {
    const before = await credits.creditBalance(paid.workspaceId)
    const may = await assistantMayAsk(paid.workspaceId)
    expect(may).toEqual({ ok: true, free: true })
    await chargeAssistantQuestion(paid.workspaceId, true)
    expect(await credits.creditBalance(paid.workspaceId)).toBe(before)
  })
})
