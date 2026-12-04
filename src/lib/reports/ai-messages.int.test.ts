// "Mensajes de la IA" counts only what an AI agent sent; other bot messages
// are "automatic", and failed sends don't count at all.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/reports/ai-messages
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('report AI messages', async () => {
  if (!pg) return
  const { buildReport } = await import('./service')
  const { resolveRange } = await import('./range')
  const ws = await pg.workspace()
  afterAll(async () => {
    await pg.cleanup(ws)
  })

  it('splits AI agent messages from automatic ones and leaves out failed sends', async () => {
    const agent = await ws.db.ai_agents.create({ data: { workspace_id: ws.workspaceId, name: 'Sofía' }, select: { id: true } })
    const contact = await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Ana' }, select: { id: true } })
    const conv = await ws.db.conversations.create({ data: { workspace_id: ws.workspaceId, contact_id: contact.id, status: 'open' }, select: { id: true } })
    const msg = (data: Record<string, unknown>) =>
      ws.db.messages.create({ data: { workspace_id: ws.workspaceId, conversation_id: conv.id, sender_type: 'bot', content_text: 'x', ...data } })
    await msg({ ai_agent_id: agent.id })
    await msg({ ai_agent_id: agent.id })
    await msg({ metadata: { source: 'booking', kind: 'confirmation' } })
    for (let i = 0; i < 5; i++) await msg({ status: 'failed', metadata: { source: 'booking', kind: 'feedback' } })

    const workspace = await pg.prisma.workspaces.findUniqueOrThrow({ where: { id: ws.workspaceId } })
    const range = resolveRange('today', 'America/Lima')!
    const res = await buildReport({ workspace: workspace as never, userId: ws.userId, scope: 'workspace', range, channelId: null, agentId: null, teamId: null })
    if (!res.ok) throw new Error(res.error)
    const ai = res.report.ai!
    expect(ai.agents.reduce((s, r) => s + r.replies, 0)).toBe(2)
    expect(ai.agents.filter((r) => r.replies > 0).map((r) => r.aiAgentId)).toEqual([agent.id])
    expect(ai.automatic).toEqual({ messages: 1, conversations: 1 })
  })
})
