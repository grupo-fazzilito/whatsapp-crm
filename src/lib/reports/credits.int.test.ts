// The AI section of the report shows credits (never tokens or money).
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/reports/credits
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('report credits', async () => {
  if (!pg) return
  const { buildReport } = await import('./service')
  const { resolveRange } = await import('./range')
  const { grantCredits, spendCredits } = await import('@/lib/billing/credits')
  const ws = await pg.workspace()
  afterAll(async () => {
    await pg.cleanup(ws)
  })

  it('counts the credits the AI used and the account total in the range', async () => {
    await grantCredits({ workspaceId: ws.workspaceId, amount: 50, source: 'grant', expiresAt: new Date(Date.now() + 86400_000) })
    await spendCredits({ workspaceId: ws.workspaceId, amount: 3, action: 'reply' })
    await spendCredits({ workspaceId: ws.workspaceId, amount: 1, action: 'assistant' })
    await spendCredits({ workspaceId: ws.workspaceId, amount: 2, action: 'automation_message' })
    const workspace = await pg.prisma.workspaces.findUniqueOrThrow({ where: { id: ws.workspaceId } })
    const range = resolveRange('today', 'America/Lima')!
    const res = await buildReport({ workspace: workspace as never, userId: ws.userId, scope: 'workspace', range, channelId: null, agentId: null, teamId: null })
    if (!res.ok) throw new Error(res.error)
    expect(res.report.ai?.credits).toEqual({ ai: 4, total: 6 })
    expect(JSON.stringify(res.report.ai)).not.toMatch(/cost|token/i)
  })
})
