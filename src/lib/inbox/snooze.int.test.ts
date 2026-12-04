// Snooze against a real Postgres: snooze, wake on a customer message, wake by the cron.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/inbox/snooze
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('snooze', async () => {
  if (!pg) return
  const { snoozeConversation, wakeOnCustomerMessage, wakeDueSnoozes } = await import('./snooze')
  const ws = await pg.workspace()
  const db = ws.db
  afterAll(async () => {
    await pg.cleanup(ws)
  })
  const newConversation = async () => {
    const contact = await db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Ana' }, select: { id: true } })
    return (await db.conversations.create({ data: { workspace_id: ws.workspaceId, contact_id: contact.id }, select: { id: true } })).id
  }
  const state = (id: string) => db.conversations.findFirstOrThrow({ where: { id }, select: { snoozed_until: true } })
  const events = (id: string) => db.conversation_events.findMany({ where: { conversation_id: id }, select: { type: true, data: true }, orderBy: { created_at: 'asc' } })

  it('rejects past or far-future times', async () => {
    const id = await newConversation()
    expect(await snoozeConversation(db, ws.workspaceId, id, ws.userId, new Date(Date.now() - 1000))).toEqual({ ok: false, error: 'invalid_time' })
    expect(await snoozeConversation(db, ws.workspaceId, id, ws.userId, new Date(Date.now() + 365 * 86400_000))).toEqual({ ok: false, error: 'invalid_time' })
  })

  it('the customer writing wakes it', async () => {
    const id = await newConversation()
    const res = await snoozeConversation(db, ws.workspaceId, id, ws.userId, new Date(Date.now() + 3600_000))
    expect(res.ok).toBe(true)
    expect((await state(id)).snoozed_until).not.toBeNull()
    await wakeOnCustomerMessage(ws.workspaceId, id)
    expect((await state(id)).snoozed_until).toBeNull()
    expect((await events(id)).map((e) => e.type)).toEqual(['snoozed', 'unsnoozed'])
  })

  it('the cron wakes due ones and tells who snoozed it', async () => {
    const id = await newConversation()
    await snoozeConversation(db, ws.workspaceId, id, ws.userId, new Date(Date.now() + 60_000))
    expect(await wakeDueSnoozes(new Date(Date.now() + 120_000))).toBeGreaterThanOrEqual(1)
    expect((await state(id)).snoozed_until).toBeNull()
    const note = await db.notifications.findFirst({ where: { conversation_id: id, user_id: ws.userId } })
    expect(note?.type).toBe('system')
  })
})
