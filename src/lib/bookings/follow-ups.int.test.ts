// Post-visit messages, against a real Postgres.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/bookings/follow-ups
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const send = vi.fn(async () => ({ conversationId: 'c1', messageId: 'm1', externalId: null, status: 'failed', error: 'outside the 24-hour window' }))
vi.mock('@/lib/messaging/conversations', () => ({ sendToContact: send }))
const pg = await pgTest()

describe.skipIf(!pg)('booking follow-ups', async () => {
  if (!pg) return
  const { processBookingFollowUps } = await import('./server')
  const ws = await pg.workspace()
  afterAll(async () => {
    await pg.cleanup(ws)
  })

  it('tries the feedback request once, even when it fails (it used to retry every cron run)', async () => {
    const now = new Date()
    const contact = await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Ana', phone: '+51999888777' }, select: { id: true } })
    const booking = await pg.prisma.bookings.create({
      data: {
        workspace_id: ws.workspaceId,
        contact_id: contact.id,
        customer_name: 'Ana',
        booking_date: new Date(now.getTime() - 86_400_000),
        booking_time: '10:00',
        status: 'completed',
        updated_at: new Date(now.getTime() - 24 * 3_600_000),
      },
      select: { id: true },
    })

    const first = await processBookingFollowUps(now)
    const second = await processBookingFollowUps(new Date(now.getTime() + 5 * 60_000))
    expect(send).toHaveBeenCalledTimes(1)
    expect(first).toMatchObject({ feedbackSent: 0, skipped: 1 })
    expect(second.feedbackSent).toBe(0)
    const row = await pg.prisma.bookings.findUniqueOrThrow({ where: { id: booking.id }, select: { feedback_sent: true } })
    expect(row.feedback_sent).toBe(true)
  })
})
