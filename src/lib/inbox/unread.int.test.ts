// Mark as unread against a real Postgres.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/inbox/unread
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('mark as unread', async () => {
  if (!pg) return
  const { markConversationRead, markConversationUnread } = await import('./queries')
  const ws = await pg.workspace()
  afterAll(async () => {
    await pg.cleanup(ws)
  })

  it('a read conversation gets 1 unread; one with unread messages keeps its count', async () => {
    const contact = await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Ana' }, select: { id: true } })
    const { id } = await ws.db.conversations.create({ data: { workspace_id: ws.workspaceId, contact_id: contact.id, unread_count: 0 }, select: { id: true } })
    const count = async () => (await ws.db.conversations.findFirstOrThrow({ where: { id }, select: { unread_count: true } })).unread_count
    expect(await markConversationUnread(ws.db, id)).toBe(true)
    expect(await count()).toBe(1)
    await ws.db.conversations.update({ where: { id }, data: { unread_count: 4 } })
    await markConversationUnread(ws.db, id)
    expect(await count()).toBe(4)
    await markConversationRead(ws.db, id)
    expect(await count()).toBe(0)
    expect(await markConversationUnread(ws.db, '00000000-0000-4000-8000-000000000000')).toBe(false)
  })
})
