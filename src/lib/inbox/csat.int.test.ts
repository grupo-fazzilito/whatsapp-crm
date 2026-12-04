// Satisfaction survey, against a real Postgres (the channel send is mocked).
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/inbox/csat
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const sent: { content: { type: string; text?: string }; metadata?: Record<string, unknown> }[] = []
vi.mock('@/lib/messaging/send', () => ({
  sendMessage: vi.fn(async (input: (typeof sent)[number]) => {
    sent.push(input)
    return { messageId: 'm', externalId: null, status: 'sent' }
  }),
}))
const pg = await pgTest()

describe.skipIf(!pg)('csat survey', async () => {
  if (!pg) return
  const { maybeSendCsat, handleCsatReply } = await import('./csat')
  const ws = await pg.workspace()
  afterAll(async () => {
    await pg.cleanup(ws)
  })
  beforeEach(() => {
    sent.length = 0
  })

  const enable = (enabled: boolean) =>
    pg.prisma.workspaces.update({ where: { id: ws.workspaceId }, data: { settings: { inbox: { csat: { enabled, question: '' } } } } })

  async function resolvedChat(opts: { human?: boolean; lastInMs?: number } = {}) {
    const contact = await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Ana' }, select: { id: true } })
    const conv = await ws.db.conversations.create({
      data: {
        workspace_id: ws.workspaceId,
        contact_id: contact.id,
        status: 'closed',
        assigned_agent_id: ws.userId,
        last_customer_message_at: new Date(Date.now() - (opts.lastInMs ?? 60_000)),
      },
      select: { id: true },
    })
    if (opts.human !== false) {
      await ws.db.messages.create({
        data: { workspace_id: ws.workspaceId, conversation_id: conv.id, sender_type: 'agent', sender_id: ws.userId, content_type: 'text', content_text: 'Hola' },
      })
    }
    return conv.id
  }
  const resolve = (conversationId: string, reason: string | null = null) =>
    maybeSendCsat({ workspaceId: ws.workspaceId, conversationId, resolvedBy: ws.userId, reason, locale: 'es' })
  const answer = (conversationId: string, text: string | null, replyId: string | null = null) =>
    handleCsatReply({ workspaceId: ws.workspaceId, conversationId, status: 'closed', text, replyId })

  it('sends nothing while the business has it off', async () => {
    await enable(false)
    expect(await resolve(await resolvedChat())).toBe('off')
    expect(sent).toHaveLength(0)
  })

  it('skips spam, AI-only chats and customers outside the 24-hour window', async () => {
    await enable(true)
    expect(await resolve(await resolvedChat(), 'Spam o equivocado')).toBe('skipped_reason')
    expect(await resolve(await resolvedChat({ human: false }))).toBe('no_human')
    expect(await resolve(await resolvedChat({ lastInMs: 25 * 3600_000 }))).toBe('window')
    expect(sent).toHaveLength(0)
  })

  it('asks, takes the rating without reopening, then the comment', async () => {
    await enable(true)
    const id = await resolvedChat()
    expect(await resolve(id)).toBe('sent')
    expect(sent[0].content.type).toBe('list')
    expect(sent[0].metadata?.source).toBe('csat')
    expect(await resolve(id)).toBe('pending')

    expect(await answer(id, '2')).toBe(true)
    expect(await answer(id, 'Tardaron mucho')).toBe(true)
    const survey = await ws.db.csat_surveys.findFirstOrThrow({ where: { conversation_id: id } })
    expect(survey).toMatchObject({ status: 'commented', rating: 2, comment: 'Tardaron mucho', agent_id: ws.userId })
    const event = await ws.db.conversation_events.findFirstOrThrow({ where: { conversation_id: id, type: 'csat' } })
    expect(event.note).toBe('Tardaron mucho')
    // A later message is a new topic.
    expect(await answer(id, 'Hola otra vez')).toBe(false)
  })

  it('a message that is not a rating drops the survey', async () => {
    await enable(true)
    const id = await resolvedChat()
    await resolve(id)
    expect(await answer(id, 'Quiero otro pedido')).toBe(false)
    expect(await answer(id, '5')).toBe(false)
    const survey = await ws.db.csat_surveys.findFirstOrThrow({ where: { conversation_id: id } })
    expect(survey.rating).toBeNull()
  })
})
