// Free plan: at most 2 active automations in total (automations, flows and comment rules).
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/billing/automation-limit
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const pg = await pgTest()

describe.skipIf(!pg)('free plan automation limit', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const { activeAutomationCount, canActivateAutomation } = await import('./automation-limit')
  const ws = await workspace({ name: 'Automation limit' })
  afterAll(async () => {
    await cleanup(ws)
    await prisma.$disconnect()
  })

  it('counts automations, flows and comment rules together; paused ones and the one being turned on don\'t count', async () => {
    const W = ws.workspaceId
    expect(await canActivateAutomation(W)).toBe(true)
    const rule = await prisma.comment_rules.create({ data: { workspace_id: W, name: 'R', public_replies: ['hola'] } })
    const flow = await prisma.flows.create({ data: { workspace_id: W, user_id: ws.userId, name: 'F', trigger_type: 'keyword', status: 'active' } })
    await prisma.flows.create({ data: { workspace_id: W, user_id: ws.userId, name: 'Borrador', trigger_type: 'keyword', status: 'draft' } })
    expect(await activeAutomationCount(W)).toBe(2)
    expect(await canActivateAutomation(W)).toBe(false)
    // Re-activating one that is already on stays allowed.
    expect(await canActivateAutomation(W, { kind: 'flow', id: flow.id })).toBe(true)
    await prisma.comment_rules.update({ where: { id: rule.id }, data: { enabled: false } })
    expect(await canActivateAutomation(W)).toBe(true)
  })

  it('the paid plan has no limit', async () => {
    const W = ws.workspaceId
    await prisma.automations.create({ data: { workspace_id: W, user_id: ws.userId, name: 'A', trigger_type: 'keyword', is_active: true } })
    expect(await canActivateAutomation(W)).toBe(false)
    await prisma.token_subscriptions.create({
      data: { workspace_id: W, customer_id: 'cus_limit', subscription_id: `sub_limit_${W}`, provider: 'culqi', currency: 'PEN', tokens: 2000, price_cents: 3999, status: 'active', current_period_end: new Date(Date.now() + 30 * 86_400_000) },
    })
    expect(await canActivateAutomation(W)).toBe(true)
  })
})
