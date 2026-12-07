// A tag put on (or taken off) a chat is put on (or taken off) its contact.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/inbox/chat-tags
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/workspace/context', () => ({ requireWorkspace: vi.fn() }))

const pg = await pgTest()

describe.skipIf(!pg)('chat tags', async () => {
  if (!pg) return
  const { requireWorkspace } = await import('@/lib/workspace/context')
  const route = await import('@/app/api/conversations/[id]/tags/route')
  const ws = await pg.workspace()
  afterAll(() => pg.cleanup(ws))
  vi.mocked(requireWorkspace).mockResolvedValue({ ok: true, ctx: { user: { id: ws.userId }, workspace: { id: ws.workspaceId }, role: 'agent', db: ws.db } } as never)

  it('keeps the contact tags in step with the chat', async () => {
    const W = ws.workspaceId
    const contact = await ws.db.contacts.create({ data: { workspace_id: W, name: 'Ana' } })
    const conv = await ws.db.conversations.create({ data: { workspace_id: W, contact_id: contact.id } })
    const tag = await ws.db.tags.create({ data: { workspace_id: W, user_id: ws.userId, name: 'Interesado', color: '#22c55e' } })
    const params = { params: Promise.resolve({ id: conv.id }) }
    const contactTags = () => ws.db.contact_tags.findMany({ where: { contact_id: contact.id }, select: { tag_id: true } })

    const res = await route.POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ tag_id: tag.id }) }), params)
    expect(res.status).toBe(200)
    expect(await contactTags()).toEqual([{ tag_id: tag.id }])

    // Applying it again (the contact already has it) doesn't fail.
    expect((await route.POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ tag_id: tag.id }) }), params)).status).toBe(200)

    await route.DELETE(new Request(`http://x?tag_id=${tag.id}`, { method: 'DELETE' }), params)
    expect(await contactTags()).toEqual([])
    expect(await ws.db.conversation_tags.count({ where: { conversation_id: conv.id } })).toBe(0)
  })
})
