// Marian's tools per person and the day summary, against a real PostgreSQL.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/assistant/tools
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }))
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => void fn() }))

const pg = await pgTest()

describe.skipIf(!pg)('assistant tools', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const { memberActor } = await import('@/lib/mcp/auth')
  const { collectTools } = await import('./tools')
  const { daySummary } = await import('./day')
  let ws: Awaited<ReturnType<typeof workspace>>
  let agentId = ''

  beforeAll(async () => {
    ws = await workspace({ name: 'Marian tools' })
    const u = await prisma.users.create({ data: { email: `t-${crypto.randomUUID()}@test.local`, meta: {} } })
    agentId = u.id
    await prisma.workspace_members.create({ data: { workspace_id: ws.workspaceId, user_id: u.id, role: 'agent', status: 'active', inbox_scope: 'assigned' } })
    const c1 = await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Ana', phone: '+51900000001' } })
    await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Luis', phone: '+51900000002' } })
    await ws.db.orders.create({ data: { workspace_id: ws.workspaceId, contact_id: c1.id, customer_name: 'Ana', total: 40 } })
    await ws.db.tasks.create({ data: { workspace_id: ws.workspaceId, title: 'Llamar a Ana', due_at: new Date(Date.now() - 60_000), assignee_user_id: ws.userId } })
  })
  afterAll(async () => {
    await cleanup(ws)
    await prisma.users.deleteMany({ where: { id: agentId } })
    await prisma.$disconnect()
  })

  it('an owner gets every tool; writes are marked; an agent gets no admin tools', async () => {
    const owner = (await memberActor(ws.userId, ws.workspaceId, { requireMcp: false }))!
    const tools = await collectTools(owner, 'es')
    const names = tools.map((t) => t.name)
    expect(names).toEqual(expect.arrayContaining(['day_summary', 'day_report_pdf', 'get_report', 'create_automation', 'list_orders']))
    expect(tools.find((t) => t.name === 'create_automation')!.write).toBe(true)
    expect(tools.find((t) => t.name === 'get_report')!.write).toBe(false)
    expect(tools.find((t) => t.name === 'list_orders')!.parameters).toMatchObject({ type: 'object' })

    const agent = (await memberActor(agentId, ws.workspaceId, { requireMcp: false }))!
    const agentNames = (await collectTools(agent, 'es')).map((t) => t.name)
    expect(agentNames).toContain('day_summary')
    expect(agentNames).not.toContain('create_automation')
  })

  it('a tool runs as the person', async () => {
    const owner = (await memberActor(ws.userId, ws.workspaceId, { requireMcp: false }))!
    const tools = await collectTools(owner, 'es')
    expect(await tools.find((t) => t.name === 'get_business')!.run({})).toContain('Marian tools')
    expect(await tools.find((t) => t.name === 'list_orders')!.run({ limit: 'x' })).toMatch(/^ERROR: invalid arguments/)
  })

  it('the day: the owner sees the business, an agent only their own', async () => {
    const owner = (await memberActor(ws.userId, ws.workspaceId, { requireMcp: false }))!
    const day = await daySummary(owner)
    expect(day.scope).toBe('workspace')
    expect(day.newContacts!.total).toBe(2)
    expect(day.tasksDueToday).toBe(1)
    expect(day.openDeals).toBe(await ws.db.deals.count({ where: { status: 'open' } }))
    expect(day.today.orders).toBeGreaterThanOrEqual(0)

    const agent = (await memberActor(agentId, ws.workspaceId, { requireMcp: false }))!
    const mine = await daySummary(agent)
    expect(mine.scope).toBe('personal')
    expect(mine.newContacts).toBeNull()
    expect(mine.openDeals).toBeNull()
    expect(mine.tasksDueToday).toBe(0)
  })
})
