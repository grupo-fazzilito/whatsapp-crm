// What the Training tab says the agent reads from the system, on PostgreSQL:
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/ai/agent-knowledge.int.test.ts
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/workspace/context', () => ({ requireWorkspace: vi.fn() }))

const pg = await pgTest()

describe.skipIf(!pg)('agent knowledge summary', async () => {
  const { requireWorkspace } = await import('@/lib/workspace/context')
  const route = await import('@/app/api/agents/[id]/route')
  type Made = Awaited<ReturnType<NonNullable<typeof pg>['workspace']>>
  let a: Made

  beforeAll(async () => {
    a = await pg!.workspace()
  })
  afterAll(async () => {
    await pg!.cleanup(a)
    await pg!.prisma.$disconnect()
  })

  it('counts active data and only the FAQs this agent may use', async () => {
    const agent = await a.db.ai_agents.create({ data: { workspace_id: a.workspaceId, name: 'Recepcionista' } })
    const other = await a.db.ai_agents.create({ data: { workspace_id: a.workspaceId, name: 'Ventas' } })
    await a.db.faqs.createMany({
      data: [
        { workspace_id: a.workspaceId, question: 'q1', answer: 'a', ai_agent_ids: [] },
        { workspace_id: a.workspaceId, question: 'q2', answer: 'a', ai_agent_ids: [agent.id] },
        { workspace_id: a.workspaceId, question: 'q3', answer: 'a', ai_agent_ids: [other.id] },
      ],
    })
    await a.db.products.createMany({
      data: [
        { workspace_id: a.workspaceId, name: 'Torta', price: 50, is_active: true },
        { workspace_id: a.workspaceId, name: 'Vieja', price: 10, is_active: false },
      ],
    })
    vi.mocked(requireWorkspace).mockResolvedValue({
      ok: true,
      ctx: { user: { id: a.userId }, workspace: { id: a.workspaceId, description: null, address: 'Av. Larco 123', phone: null }, role: 'agent', db: a.db },
    } as never)

    const res = await route.GET(new Request('http://local/x'), { params: Promise.resolve({ id: agent.id }) })
    expect(res.status).toBe(200)
    const { knowledge } = await res.json()
    expect(knowledge).toMatchObject({ profile: true, products: 1, faqs: 2, services: 0 })
  })
})
