// Auto-close, against a real Postgres.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/inbox/auto-close
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('auto-close', async () => {
  if (!pg) return
  const { closeInactiveConversations } = await import('./auto-close')
  const ws = await pg.workspace()
  afterAll(async () => {
    await pg.cleanup(ws)
  })

  it('closes quiet chats the customer never answered, only for businesses that turned it on', async () => {
    const now = new Date()
    const h = (n: number) => new Date(now.getTime() - n * 3600_000)
    const contact = await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Ana' }, select: { id: true } })
    const conv = (data: Record<string, unknown>) =>
      ws.db.conversations.create({ data: { workspace_id: ws.workspaceId, contact_id: contact.id, status: 'open', ...data }, select: { id: true } })
    const quiet = await conv({ last_message_at: h(30), last_customer_message_at: h(31) })
    const owed = await conv({ last_message_at: h(30), last_customer_message_at: h(30) })
    const recent = await conv({ last_message_at: h(2), last_customer_message_at: h(3) })
    const snoozed = await conv({ last_message_at: h(30), last_customer_message_at: h(31), snoozed_until: new Date(now.getTime() + 3600_000) })

    expect(await closeInactiveConversations(now)).toBe(0)
    await pg.prisma.workspaces.update({ where: { id: ws.workspaceId }, data: { settings: { inbox: { auto_close: { hours: 24 } } } } })
    expect(await closeInactiveConversations(now)).toBe(1)

    const status = async (id: string) => (await ws.db.conversations.findFirstOrThrow({ where: { id }, select: { status: true, close_reason: true } }))
    expect(await status(quiet.id)).toEqual({ status: 'closed', close_reason: 'Sin respuesta del cliente' })
    for (const c of [owed, recent, snoozed]) expect((await status(c.id)).status).toBe('open')
    const ev = await ws.db.conversation_events.findFirstOrThrow({ where: { conversation_id: quiet.id, type: 'resolved' } })
    expect(ev.data).toMatchObject({ auto: true, hours: 24 })
  })
})
