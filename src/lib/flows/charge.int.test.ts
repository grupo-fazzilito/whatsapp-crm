// Flows are free (2026-12-13): a run charges nothing, however many messages it sends.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/flows/charge
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const pg = await pgTest()

describe.skipIf(!pg)('flow run charge', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const credits = await import('@/lib/billing/credits')
  const { chargeFlowRun } = await import('./charge')
  let ws: Awaited<ReturnType<typeof workspace>>

  beforeAll(async () => {
    ws = await workspace({ name: 'Flow charge' })
    await credits.grantCredits({ workspaceId: ws.workspaceId, amount: 10, source: 'grant', expiresAt: new Date(Date.now() + 86_400_000) })
  })
  afterAll(async () => {
    await cleanup(ws)
    await prisma.$disconnect()
  })

  it('flows are free: running them takes no credits', async () => {
    const before = await credits.creditBalance(ws.workspaceId)
    await chargeFlowRun(ws.workspaceId, randomUUID(), null as unknown as string)
    await chargeFlowRun(ws.workspaceId, randomUUID(), null as unknown as string)
    expect(await credits.creditBalance(ws.workspaceId)).toBe(before)
    expect(await credits.canSpend(ws.workspaceId, 'automation_message')).toBe(true)
  })
})
