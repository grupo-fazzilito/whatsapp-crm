// Post-visit messages, against a real Postgres.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/bookings/follow-ups
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const state = { conversationId: null as string | null, sendStatus: 'sent' as 'sent' | 'failed' }
type Sent = { messageId: string; externalId: string; status: 'sent' | 'failed'; error?: string }
const sendMessage = vi.fn<(input: { content: { type: string; templateName?: string; text?: string; components?: unknown } }) => Promise<Sent>>(async () => ({
  messageId: '',
  externalId: 'wamid.1',
  status: state.sendStatus,
  error: state.sendStatus === 'failed' ? 'rejected' : undefined,
}))
vi.mock('@/lib/messaging/send', () => ({ sendMessage }))
vi.mock('@/lib/messaging/conversations', () => ({ conversationForContact: vi.fn(async () => state.conversationId), sendToContact: vi.fn() }))
const pg = await pgTest()

describe.skipIf(!pg)('booking follow-ups', async () => {
  if (!pg) return
  const { processBookingFollowUps } = await import('./server')
  const ws = await pg.workspace()
  afterAll(async () => {
    await pg.cleanup(ws)
  })
  beforeEach(() => {
    sendMessage.mockClear()
    state.sendStatus = 'sent'
  })

  const now = new Date()
  const h = (n: number) => new Date(now.getTime() - n * 3_600_000)
  const contact = await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Ana' }, select: { id: true } })
  const channel = await pg.prisma.channels.create({ data: { workspace_id: ws.workspaceId, type: 'whatsapp', name: 'WA', external_id: `wa-${Date.now()}` }, select: { id: true } })
  const conv = await ws.db.conversations.create({
    data: { workspace_id: ws.workspaceId, contact_id: contact.id, channel_id: channel.id, status: 'open', last_customer_message_at: h(30) },
    select: { id: true },
  })
  state.conversationId = conv.id
  const booking = () =>
    pg.prisma.bookings.create({
      data: { workspace_id: ws.workspaceId, contact_id: contact.id, customer_name: 'Ana', booking_date: h(26), booking_time: '10:00', status: 'completed', updated_at: h(24) },
      select: { id: true },
    })
  const flagged = async (id: string) => (await pg.prisma.bookings.findUniqueOrThrow({ where: { id }, select: { feedback_sent: true } })).feedback_sent

  it('tries once, even when it fails (it used to retry every cron run)', async () => {
    const b = await booking()
    state.sendStatus = 'failed'
    await pg.prisma.conversations.update({ where: { id: conv.id }, data: { last_customer_message_at: h(1) } })
    expect(await processBookingFollowUps(now)).toMatchObject({ feedbackSent: 0, skipped: 1 })
    expect(await processBookingFollowUps(new Date(now.getTime() + 5 * 60_000))).toMatchObject({ feedbackSent: 0, skipped: 0 })
    expect(sendMessage).toHaveBeenCalledTimes(1)
    expect(await flagged(b.id)).toBe(true)
  })

  it('writes plain text while the 24-hour window is open', async () => {
    await booking()
    await pg.prisma.conversations.update({ where: { id: conv.id }, data: { last_customer_message_at: h(1) } })
    expect(await processBookingFollowUps(now)).toMatchObject({ feedbackSent: 1 })
    expect(sendMessage.mock.calls[0][0].content.type).toBe('text')
  })

  it('with the window closed, sends nothing until the template is approved, then the template', async () => {
    await pg.prisma.conversations.update({ where: { id: conv.id }, data: { last_customer_message_at: h(30) } })
    await booking()
    expect(await processBookingFollowUps(now)).toMatchObject({ feedbackSent: 0, skipped: 1 })
    expect(sendMessage).not.toHaveBeenCalled()

    await pg.prisma.message_templates.create({
      data: { workspace_id: ws.workspaceId, name: 'opinion_cita_whasalia', language: 'es', category: 'Utility', body_text: 'x', status: 'Approved' },
    })
    await booking()
    expect(await processBookingFollowUps(now)).toMatchObject({ feedbackSent: 1 })
    const content = sendMessage.mock.calls[0][0].content
    expect(content).toMatchObject({ type: 'template', templateName: 'opinion_cita_whasalia' })
    expect(JSON.stringify(content.components)).toContain('Ana')
  })
})
