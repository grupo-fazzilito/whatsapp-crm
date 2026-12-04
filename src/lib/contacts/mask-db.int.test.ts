// Contact data masking, against a real Postgres.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/contacts
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('contact data mask (db)', async () => {
  if (!pg) return
  const { maskingDb } = await import('./mask-db')
  const ws = await pg.workspace()
  afterAll(async () => {
    await pg.cleanup(ws)
  })

  it('reads come masked (also nested) and updates cannot touch phone or email', async () => {
    const contact = await ws.db.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Ana', phone: '+51912345678', email: 'ana@gmail.com' }, select: { id: true } })
    await ws.db.conversations.create({ data: { workspace_id: ws.workspaceId, contact_id: contact.id, status: 'open' } })
    const db = maskingDb(ws.db)

    const c = await db.contacts.findFirstOrThrow({ where: { id: contact.id } })
    expect(c.phone).toBe('+51 9•• ••• 678')
    expect(c.email).toBe('a•••@gmail.com')
    expect(c.created_at).toEqual((await ws.db.contacts.findFirstOrThrow({ where: { id: contact.id } })).created_at)

    const conv = await db.conversations.findFirstOrThrow({ where: { contact_id: contact.id }, include: { contacts: true } })
    expect(conv.contacts?.phone).toBe('+51 9•• ••• 678')

    // Search by the real number still finds them.
    expect(await db.contacts.count({ where: { phone: '+51912345678' } })).toBe(1)

    await db.contacts.update({ where: { id: contact.id }, data: { name: 'Ana P', phone: '+51 9•• ••• 678', email: 'x@y.pe' } })
    const raw = await ws.db.contacts.findFirstOrThrow({ where: { id: contact.id } })
    expect(raw).toMatchObject({ name: 'Ana P', phone: '+51912345678', email: 'ana@gmail.com' })
  })
})
