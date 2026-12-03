// Exports are for the paid plan, against a real PostgreSQL.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/billing/paid-only
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const pg = await pgTest()

describe.skipIf(!pg)('paid-only exports', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const { paidOnly } = await import('./paid-only')
  const ws = await workspace({ name: 'Paid only' })
  afterAll(async () => {
    await cleanup(ws)
    await prisma.$disconnect()
  })

  it('refuses on the free plan and allows on the paid one', async () => {
    const locked = await paidOnly(ws.workspaceId)
    expect(locked?.status).toBe(402)
    expect(await locked?.json()).toMatchObject({ code: 'paid_plan_required' })

    await prisma.token_subscriptions.create({
      data: { workspace_id: ws.workspaceId, customer_id: 'cus_paid_only', subscription_id: `sub_paid_only_${ws.workspaceId}`, provider: 'culqi', currency: 'PEN', tokens: 1000, price_cents: 3990, status: 'active', current_period_end: new Date(Date.now() + 30 * 86_400_000) },
    })
    expect(await paidOnly(ws.workspaceId)).toBeNull()
  })
})
