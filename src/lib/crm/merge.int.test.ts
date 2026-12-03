// «Unir con otro contacto» against a real PostgreSQL:
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/crm/merge
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'
import type { LoadedChannel } from '@/lib/channels'

vi.mock('server-only', () => ({}))

const pg = await pgTest()

describe.skipIf(!pg)('mergeContacts on PostgreSQL', async () => {
  const { mergeContacts, mergePreview, MergeError } = await import('./merge')
  const { findOrCreateConversation } = await import('@/lib/messaging/ingest')
  let a: Awaited<ReturnType<NonNullable<typeof pg>['workspace']>>
  let b: Awaited<ReturnType<NonNullable<typeof pg>['workspace']>>

  beforeAll(async () => {
    a = await pg!.workspace()
    b = await pg!.workspace()
  })
  afterAll(() => pg!.cleanup(a, b))

  async function fixture() {
    const db = a.db
    const ws = a.workspaceId
    const igChannel = await db.channels.create({ data: { workspace_id: ws, type: 'instagram', name: 'IG', external_id: `ig-${randomUUID()}` } })
    const target = await db.contacts.create({ data: { workspace_id: ws, name: 'Ana', phone: null, email: 'ana@x.com' } })
    const source = await db.contacts.create({ data: { workspace_id: ws, name: 'ana.ig2', phone: '+51999000111', company: 'ACME', avatar_url: 'https://x/a.png' } })
    const igT = `igT-${randomUUID()}`
    const igS = `igS-${randomUUID()}`
    await db.contact_identities.createMany({
      data: [
        { workspace_id: ws, contact_id: target.id, channel_type: 'instagram', external_id: igT, handle: '@ana' },
        { workspace_id: ws, contact_id: source.id, channel_type: 'instagram', external_id: igS, handle: '@ana.ig2' },
        { workspace_id: ws, contact_id: source.id, channel_type: 'whatsapp', external_id: `51999${Date.now()}`.slice(0, 13) },
      ],
    })
    const [t1, t2, t3] = await Promise.all(['vip', 'promo', 'lima'].map((name) => db.tags.create({ data: { workspace_id: ws, name: `${name}-${randomUUID().slice(0, 6)}` } })))
    await db.contact_tags.createMany({
      data: [
        { workspace_id: ws, contact_id: target.id, tag_id: t1.id },
        { workspace_id: ws, contact_id: target.id, tag_id: t2.id },
        { workspace_id: ws, contact_id: source.id, tag_id: t2.id },
        { workspace_id: ws, contact_id: source.id, tag_id: t3.id },
      ],
    })
    const [f1, f2, f3] = await Promise.all(['DNI', 'Ciudad', 'Talla'].map((field_name) => db.custom_fields.create({ data: { workspace_id: ws, field_name } })))
    await db.contact_custom_values.createMany({
      data: [
        { workspace_id: ws, contact_id: target.id, custom_field_id: f1.id, value: 'T-dni' },
        { workspace_id: ws, contact_id: source.id, custom_field_id: f1.id, value: 'S-dni' },
        { workspace_id: ws, contact_id: source.id, custom_field_id: f2.id, value: 'Lima' },
        { workspace_id: ws, contact_id: target.id, custom_field_id: f3.id, value: 'M' },
        { workspace_id: ws, contact_id: source.id, custom_field_id: f3.id, value: 'L' },
      ],
    })
    const convT = await db.conversations.create({ data: { workspace_id: ws, contact_id: target.id, channel_id: igChannel.id } })
    const convS = await db.conversations.create({ data: { workspace_id: ws, contact_id: source.id, channel_id: igChannel.id } })
    const convWa = await db.conversations.create({ data: { workspace_id: ws, contact_id: source.id, channel_type: 'whatsapp' } })
    await db.messages.createMany({
      data: [
        { workspace_id: ws, conversation_id: convT.id, sender_type: 'customer', content_text: 'hola desde T' },
        { workspace_id: ws, conversation_id: convS.id, sender_type: 'customer', content_text: 'hola desde S' },
      ],
    })
    await db.contact_notes.create({ data: { workspace_id: ws, contact_id: source.id, note_text: 'nota S' } })
    const pipeline = await db.pipelines.create({ data: { workspace_id: ws, name: 'Ventas' } })
    const stage = await db.pipeline_stages.create({ data: { workspace_id: ws, pipeline_id: pipeline.id, name: 'Nuevo', position: 0 } })
    const deal = await db.deals.create({ data: { workspace_id: ws, contact_id: source.id, title: 'Venta S', pipeline_id: pipeline.id, stage_id: stage.id } })
    const task = await db.tasks.create({ data: { workspace_id: ws, contact_id: source.id, title: 'Llamar S' } })
    await db.contact_touches.create({ data: { workspace_id: ws, contact_id: source.id, channel_type: 'instagram', source_type: 'ad' } })
    await db.lead_profiles.create({ data: { workspace_id: ws, contact_id: target.id, score: 10, zones: ['Miraflores'] } })
    await db.lead_profiles.create({ data: { workspace_id: ws, contact_id: source.id, score: 40, temperature: 'warm', zones: ['Surco'], operation: 'buy' } })
    return { igChannel, target, source, igT, igS, tags: [t1, t2, t3], fields: [f1, f2, f3], convT, convS, convWa, deal, task }
  }

  it('moves everything to the target, dedupes, honours choices and deletes the source', async () => {
    const fx = await fixture()
    const db = a.db

    const preview = await mergePreview(a.workspaceId, fx.target.id, fx.source.id)
    expect(preview.custom_conflicts.map((c) => c.id).sort()).toEqual([fx.fields[0].id, fx.fields[2].id].sort())

    const r = await mergeContacts(a.workspaceId, {
      targetId: fx.target.id,
      sourceId: fx.source.id,
      choices: { fields: { name: 'target' }, custom_values: { [fx.fields[2].id]: 'source' } },
      actorUserId: a.userId,
    })
    // Name stays the target's; empty phone / company / avatar come from the source; email stays.
    expect(r.contact).toMatchObject({ name: 'Ana', phone: '+51999000111', email: 'ana@x.com', company: 'ACME', avatar_url: 'https://x/a.png' })
    expect(await db.contacts.count({ where: { id: fx.source.id } })).toBe(0)

    // Tags: union without duplicates.
    const tags = await db.contact_tags.findMany({ where: { contact_id: fx.target.id }, select: { tag_id: true } })
    expect(tags.map((t) => t.tag_id).sort()).toEqual(fx.tags.map((t) => t.id).sort())

    // Custom values: target wins on conflict unless the source was chosen; source-only kept.
    const values = Object.fromEntries((await db.contact_custom_values.findMany({ where: { contact_id: fx.target.id } })).map((v) => [v.custom_field_id, v.value]))
    expect(values).toEqual({ [fx.fields[0].id]: 'T-dni', [fx.fields[1].id]: 'Lima', [fx.fields[2].id]: 'L' })

    // Identities and chats: all on the target, chats still separate.
    expect(await db.contact_identities.count({ where: { contact_id: fx.target.id } })).toBe(3)
    const convs = await db.conversations.findMany({ where: { contact_id: fx.target.id }, select: { id: true, contact_identity_id: true } })
    expect(convs.map((c) => c.id).sort()).toEqual([fx.convT.id, fx.convS.id, fx.convWa.id].sort())
    expect(await db.messages.count({ where: { conversation_id: fx.convS.id } })).toBe(1)
    expect(await db.messages.count({ where: { conversation_id: fx.convT.id } })).toBe(1)

    // Both Instagram chats are pinned to their own account.
    const idOf = async (ext: string) => (await db.contact_identities.findFirstOrThrow({ where: { external_id: ext } })).id
    const pin = Object.fromEntries(convs.map((c) => [c.id, c.contact_identity_id]))
    expect(pin[fx.convT.id]).toBe(await idOf(fx.igT))
    expect(pin[fx.convS.id]).toBe(await idOf(fx.igS))

    // A new message from each account lands in its own chat.
    const channel = { id: fx.igChannel.id, workspace_id: a.workspaceId, type: 'instagram' } as unknown as LoadedChannel
    expect((await findOrCreateConversation(channel, fx.target.id, [fx.igS]))?.id).toBe(fx.convS.id)
    expect((await findOrCreateConversation(channel, fx.target.id, [fx.igT]))?.id).toBe(fx.convT.id)

    // Everything else moved.
    expect(await db.deals.count({ where: { id: fx.deal.id, contact_id: fx.target.id } })).toBe(1)
    expect(await db.tasks.count({ where: { id: fx.task.id, contact_id: fx.target.id } })).toBe(1)
    expect(await db.contact_touches.count({ where: { contact_id: fx.target.id } })).toBe(1)
    const notes = await db.contact_notes.findMany({ where: { contact_id: fx.target.id }, select: { note_text: true } })
    expect(notes.map((n) => n.note_text)).toEqual(expect.arrayContaining(['nota S', expect.stringContaining('Contacto unido con «ana.ig2»')]))
    const lead = await db.lead_profiles.findMany({ where: { contact_id: fx.target.id } })
    expect(lead).toHaveLength(1)
    expect(lead[0]).toMatchObject({ score: 40, operation: 'buy' })
    expect([...lead[0].zones].sort()).toEqual(['Miraflores', 'Surco'])
    expect(await db.conversation_events.count({ where: { type: 'contact_merged', conversation_id: { in: convs.map((c) => c.id) } } })).toBe(3)
    expect(r.moved).toMatchObject({ conversations: 2, contact_identities: 2, contact_tags: 1, deals: 1, tasks: 1 })
  })

  it('never reaches another workspace', async () => {
    const mine = await a.db.contacts.create({ data: { workspace_id: a.workspaceId, name: 'Mía' } })
    const theirs = await b.db.contacts.create({ data: { workspace_id: b.workspaceId, name: 'Ajena' } })
    await b.db.contact_notes.create({ data: { workspace_id: b.workspaceId, contact_id: theirs.id, note_text: 'de B' } })

    await expect(mergeContacts(a.workspaceId, { targetId: mine.id, sourceId: theirs.id })).rejects.toBeInstanceOf(MergeError)
    await expect(mergeContacts(b.workspaceId, { targetId: theirs.id, sourceId: mine.id })).rejects.toBeInstanceOf(MergeError)
    await expect(mergePreview(a.workspaceId, mine.id, theirs.id)).rejects.toBeInstanceOf(MergeError)
    await expect(mergeContacts(a.workspaceId, { targetId: mine.id, sourceId: mine.id })).rejects.toMatchObject({ code: 'same_contact' })

    expect(await b.db.contacts.count({ where: { id: theirs.id } })).toBe(1)
    expect(await a.db.contacts.count({ where: { id: mine.id } })).toBe(1)
    expect(await b.db.contact_notes.count({ where: { contact_id: theirs.id } })).toBe(1)
  })

  it('rolls back everything when a step fails', async () => {
    const t = await a.db.contacts.create({ data: { workspace_id: a.workspaceId, name: 'T2' } })
    const s = await a.db.contacts.create({ data: { workspace_id: a.workspaceId, name: 'S2' } })
    const note = await a.db.contact_notes.create({ data: { workspace_id: a.workspaceId, contact_id: s.id, note_text: 'x' } })
    // An actor that is not a user breaks the trail note (FK) after rows were moved.
    await expect(mergeContacts(a.workspaceId, { targetId: t.id, sourceId: s.id, actorUserId: randomUUID() })).rejects.toThrow()
    expect(await a.db.contacts.count({ where: { id: s.id } })).toBe(1)
    expect((await a.db.contact_notes.findFirstOrThrow({ where: { id: note.id } })).contact_id).toBe(s.id)
  })
})
