// Broadcast audiences by customer origin and from a CSV.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/broadcasts
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('broadcast audience by origin and CSV', async () => {
  if (!pg) return
  const bc = await import('./audience')
  const { contactIdsWithOrigin, originOptions } = await import('./origin-audience')
  const ws = await pg.workspace()
  const other = await pg.workspace()
  const W = ws.workspaceId
  afterAll(() => pg.cleanup(ws, other))

  const contact = (name: string, phone: string | null = null) => ws.db.contacts.create({ data: { workspace_id: W, name, phone } })
  const link = await ws.db.campaign_links.create({ data: { workspace_id: W, name: 'Flyer', channel_type: 'whatsapp', code: `b${W.slice(0, 7).replace(/[^a-z0-9]/g, 'x')}` } })
  const touch = (contactId: string, source_type: string, extra: object, at: string) =>
    ws.db.contact_touches.create({ data: { workspace_id: W, contact_id: contactId, channel_type: 'whatsapp', source_type, created_at: new Date(at), ...extra } })

  const adFirst = await contact('Ad then link', '+51911000001')
  const linkOnly = await contact('Link only', '51911000002')
  const organic = await contact('Organic', '+51911000003')
  await touch(adFirst.id, 'ad', { source_id: 'AD1', headline: 'Promo' }, '2026-11-01')
  await touch(adFirst.id, 'link', { campaign_link_id: link.id }, '2026-11-05')
  await touch(linkOnly.id, 'link', { campaign_link_id: link.id }, '2026-11-02')
  // Another workspace's touches never count here.
  const foreign = await other.db.contacts.create({ data: { workspace_id: other.workspaceId, name: 'F' } })
  await other.db.contact_touches.create({ data: { workspace_id: other.workspaceId, contact_id: foreign.id, channel_type: 'whatsapp', source_type: 'ad', source_id: 'AD1' } })

  it('filters by first touch, any touch, specific ad / link and organic', async () => {
    const ids = async (f: Parameters<typeof contactIdsWithOrigin>[1]) => (await contactIdsWithOrigin(W, f)).sort()
    expect(await ids({ source: 'ad', touch: 'first' })).toEqual([adFirst.id])
    expect(await ids({ source: 'ad', id: 'AD1', touch: 'first' })).toEqual([adFirst.id])
    expect(await ids({ source: 'ad', id: 'AD2', touch: 'first' })).toEqual([])
    expect(await ids({ source: 'link', touch: 'first' })).toEqual([linkOnly.id])
    expect(await ids({ source: 'link', id: link.id, touch: 'any' })).toEqual([adFirst.id, linkOnly.id].sort())
    expect(await ids({ source: 'organic' })).toEqual([organic.id])
    expect(await bc.estimateAudience(ws.db, { type: 'origin', origin: { source: 'link', touch: 'any' } }, W)).toBe(2)

    const opts = await originOptions(W)
    expect(opts.ads).toEqual([{ id: 'AD1', label: 'Promo', contacts: 1 }])
    expect(opts.links.map((l) => l.id)).toEqual([link.id])
  })

  it('CSV: matches existing contacts in any phone format and creates the rest', async () => {
    const contacts = await bc.resolveAudience(ws.db, W, ws.userId, {
      type: 'csv',
      csvContacts: [{ phone: '+51911000002', name: 'Otro nombre' }, { phone: '+51911000009', name: 'Nueva' }, { phone: '+51911000001' }],
    })
    expect(contacts.map((c) => c.name)).toEqual(['Link only', 'Nueva', 'Ad then link'])
    expect(contacts[1].phone).toBe('+51911000009')
    expect(await ws.db.contacts.count()).toBe(4)
  })
})
