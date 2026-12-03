// A flow costs 1 credit per run, whatever its number of messages.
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
  const { flowRunCharged, chargeFlowRun } = await import('./charge')
  let ws: Awaited<ReturnType<typeof workspace>>

  beforeAll(async () => {
    ws = await workspace({ name: 'Flow charge' })
    await credits.grantCredits({ workspaceId: ws.workspaceId, amount: 10, source: 'grant', expiresAt: new Date(Date.now() + 86_400_000) })
  })
  afterAll(async () => {
    await cleanup(ws)
    await prisma.$disconnect()
  })

  it('charges the first message of a run only, and each run once', async () => {
    const before = await credits.creditBalance(ws.workspaceId)
    const runA = randomUUID()
    const runB = randomUUID()
    expect(await flowRunCharged(ws.workspaceId, runA)).toBe(false)
    await chargeFlowRun(ws.workspaceId, runA, null as unknown as string)
    // Later messages of the same run see it paid.
    expect(await flowRunCharged(ws.workspaceId, runA)).toBe(true)
    expect(await flowRunCharged(ws.workspaceId, runB)).toBe(false)
    await chargeFlowRun(ws.workspaceId, runB, null as unknown as string)
    expect(await credits.creditBalance(ws.workspaceId)).toBe(before - 2)
  })
})
