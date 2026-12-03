// "Origen de clientes": touches recorded from webhooks, campaign link codes,
// the origin report and per-link stats.
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/origin
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('customer origin attribution', async () => {
  if (!pg) return
  const { loadChannel } = await import('@/lib/channels/store')
  const { ingestEvents } = await import('@/lib/messaging/ingest')
  const { parseWhatsAppWebhook } = await import('@/lib/channels/parsers/whatsapp')
  const { parseMetaMessagingWebhook } = await import('@/lib/channels/parsers/meta-messaging')
  const { campaignLinkStats, contactTouches, linkForRedirect, originReport } = await import('./server')
  const { linkTarget } = await import('./model')
  const ws = await pg.workspace()
  const other = await pg.workspace()
  const W = ws.workspaceId
  afterAll(() => pg.cleanup(ws, other))

  const waCh = await ws.db.channels.create({ data: { workspace_id: W, type: 'whatsapp', name: 'Ventas', external_id: `PN-${W}`, display_handle: '+51 999 888 777' } })
  const igCh = await ws.db.channels.create({ data: { workspace_id: W, type: 'instagram', name: '@tienda', external_id: `IG-${W}`, display_handle: '@tienda', settings: { username: 'tienda' } } })
  const wa = (await loadChannel(W, waCh.id))!
  const ig = (await loadChannel(W, igCh.id))!
  const flyer = await ws.db.campaign_links.create({ data: { workspace_id: W, name: 'Flyer navidad', channel_id: waCh.id, channel_type: 'whatsapp', code: `f${W.slice(0, 7).replace(/[^a-z0-9]/g, 'x')}`, message: 'Hola' } })
  const influencer = await ws.db.campaign_links.create({ data: { workspace_id: W, name: 'Influencer Ana', channel_id: igCh.id, channel_type: 'instagram', code: `i${W.slice(0, 7).replace(/[^a-z0-9]/g, 'x')}` } })
  // Another business's link with a code nobody should match here.
  const foreign = await other.db.campaign_links.create({ data: { workspace_id: other.workspaceId, name: 'X', channel_type: 'whatsapp', code: `x${W.slice(0, 7).replace(/[^a-z0-9]/g, 'x')}` } })

  const waMsg = (from: string, id: string, body: string, referral?: object) =>
    parseWhatsAppWebhook({
      object: 'whatsapp_business_account',
      entry: [{ id: 'WABA', changes: [{ field: 'messages', value: { metadata: { phone_number_id: wa.external_id }, contacts: [{ wa_id: from, profile: { name: from } }], messages: [{ from, id, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body }, ...(referral ? { referral } : {}) }] } as never }] }],
    })
  const contactOf = async (external: string) =>
    (await ws.db.contact_identities.findFirstOrThrow({ where: { external_id: external }, select: { contact_id: true } })).contact_id

  it('attributes a WhatsApp campaign link by the code in the text, only within the workspace', async () => {
    await ingestEvents(wa, waMsg('51911111111', 'w1', `Hola (ref: ${flyer.code})`))
    const c = await contactOf('51911111111')
    const touches = await contactTouches(W, c)
    expect(touches).toEqual([expect.objectContaining({ source_type: 'link', campaign_link_id: flyer.id, link_name: 'Flyer navidad', channel_type: 'whatsapp' })])

    await ingestEvents(wa, waMsg('51922222222', 'w2', `Hola (ref: ${foreign.code})`))
    expect(await contactTouches(W, await contactOf('51922222222'))).toEqual([])
  })

  it('records Click-to-WhatsApp ads, every touch, and the same arrival once', async () => {
    const ad = { source_type: 'ad', source_id: 'AD1', headline: 'Promo 2x1', source_url: 'https://fb.me/x', ctwa_clid: 'clid' }
    await ingestEvents(wa, waMsg('51933333333', 'w3', 'Info', ad))
    await ingestEvents(wa, waMsg('51933333333', 'w3b', 'Info otra vez', ad))
    await ingestEvents(wa, waMsg('51933333333', 'w3', 'Info', ad)) // webhook retry
    await ingestEvents(wa, waMsg('51933333333', 'w4', `Vengo del flyer (ref: ${flyer.code})`))
    const touches = await contactTouches(W, await contactOf('51933333333'))
    expect(touches.map((t) => [t.source_type, t.source_id ?? t.campaign_link_id])).toEqual([
      ['ad', 'AD1'],
      ['link', flyer.id],
    ])
    expect(touches[0]).toMatchObject({ headline: 'Promo 2x1' })

    // Every arrival is a line in the chat, just before the message it came with.
    const events = await ws.db.conversation_events.findMany({ where: { type: 'origin', conversations: { contact_id: await contactOf('51933333333') } }, orderBy: { created_at: 'asc' } })
    expect(events.map((e) => (e.data as { source_type: string }).source_type)).toEqual(['ad', 'link'])
    expect(events[0].data).toMatchObject({ headline: 'Promo 2x1', source_url: 'https://fb.me/x', source_id: 'AD1' })
    expect(events[1].data).toMatchObject({ link_name: 'Flyer navidad' })
    const firstMsg = await ws.db.messages.findFirstOrThrow({ where: { message_id: 'w3' } })
    expect(Date.parse(events[0].created_at as unknown as string)).toBeLessThan(Date.parse(firstMsg.created_at as unknown as string))
  })

  it('keeps an Instagram ig.me referral before the first message and links the chat later', async () => {
    const body = (ev: object) => ({ object: 'instagram', entry: [{ id: ig.external_id, time: 1, messaging: [{ sender: { id: 'IGSID9' }, recipient: { id: ig.external_id }, timestamp: Date.now(), ...ev }] }] })
    await ingestEvents(ig, parseMetaMessagingWebhook(body({ referral: { ref: influencer.code, source: 'IGME', type: 'OPEN_THREAD' } }) as never))
    const c = await contactOf('IGSID9')
    let touches = await contactTouches(W, c)
    expect(touches).toHaveLength(1)
    expect(touches[0]).toMatchObject({ source_type: 'link', campaign_link_id: influencer.id })
    expect(await ws.db.conversations.count({ where: { contact_id: c } })).toBe(0)

    await ingestEvents(ig, parseMetaMessagingWebhook(body({ message: { mid: 'ig1', text: 'hola', referral: { ref: influencer.code, source: 'IGME' } } }) as never))
    touches = await contactTouches(W, c)
    expect(touches).toHaveLength(1)
    const t = await ws.db.contact_touches.findFirstOrThrow({ where: { contact_id: c } })
    expect(t.conversation_id).not.toBeNull()
    const events = await ws.db.conversation_events.findMany({ where: { conversation_id: t.conversation_id!, type: 'origin' } })
    expect(events).toHaveLength(1)
    expect(events[0].data).toMatchObject({ source_type: 'link', link_name: 'Influencer Ana', channel_type: 'instagram' })
  })

  it('reports new contacts by first touch with orders and revenue, and per-link stats', async () => {
    const buyer = await contactOf('51911111111')
    await ws.db.orders.create({ data: { workspace_id: W, contact_id: buyer, total: 150, subtotal: 150, status: 'confirmed' } as never })
    await ws.db.orders.create({ data: { workspace_id: W, contact_id: buyer, total: 999, subtotal: 999, status: 'cancelled' } as never })
    const from = new Date(Date.now() - 3600_000)
    const to = new Date(Date.now() + 3600_000)
    const r = await originReport(W, { from, to })
    const by = Object.fromEntries(r.bySource.map((s) => [s.key, s.contacts]))
    expect(by).toEqual({ link: 2, ad: 1, organic: 1 })
    expect(r.byLink.find((l) => l.key === flyer.id)).toMatchObject({ label: 'Flyer navidad', contacts: 1, orders: 1, revenue: 150, converted: 1 })
    expect(r.byAd).toEqual([expect.objectContaining({ key: 'AD1', label: 'Promo 2x1', contacts: 1 })])
    expect(r.byChannel.find((c) => c.key === 'instagram')?.contacts).toBe(1)

    const onlyIg = await originReport(W, { from, to, channelId: igCh.id })
    expect(onlyIg.totals.contacts).toBe(1)

    const stats = await campaignLinkStats(W)
    expect(stats.get(flyer.id)).toEqual({ chats: 2, contacts: 1, orders: 1, revenue: 150, dealsWon: 0, dealsValue: 0 })
    expect(stats.get(influencer.id)).toMatchObject({ chats: 1, contacts: 1 })
    expect(stats.has(foreign.id)).toBe(false)
  })

  it('resolves the public redirect of a code', async () => {
    const found = await linkForRedirect(flyer.code)
    expect(found && linkTarget(found.link, found.channel)).toBe(`https://wa.me/51999888777?text=${encodeURIComponent(`Hola (ref: ${flyer.code})`)}`)
    expect(await linkForRedirect('nope1234')).toBeNull()
  })
})
