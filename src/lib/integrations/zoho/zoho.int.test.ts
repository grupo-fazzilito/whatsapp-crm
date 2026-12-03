// Zoho CRM end to end against a real Postgres, with Zoho's accounts and
// CRM API faked on fetch (EU data center).
// TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/integrations/zoho
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

const ACCOUNTS = 'https://accounts.zoho.eu'
const API = 'https://www.zohoapis.eu'

type Rec = Record<string, unknown> & { id: string }

/** Fake Zoho org: records per module, notes, tags and the calls made. */
const fake = {
  seq: 1000,
  Leads: new Map<string, Rec>(),
  Contacts: new Map<string, Rec>(),
  Deals: new Map<string, Rec>(),
  notes: [] as { module: string; id: string; content: string }[],
  tags: new Map<string, Set<string>>(),
  calls: [] as { method: string; url: string; body?: unknown }[],
  tokenHosts: [] as string[],
  watch: [] as { method: string; body?: unknown }[],
  revoked: [] as string[],
  converts: 0,
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}
const ok = (id: string, action = 'insert') => ({ code: 'SUCCESS', status: 'success', action, details: { id }, message: 'record added' })

function matches(r: Rec, q: URLSearchParams) {
  const email = q.get('email')
  const phone = q.get('phone')?.replace(/\D/g, '')
  if (email) return String(r.Email ?? '').toLowerCase() === email.toLowerCase()
  if (phone) return [r.Phone, r.Mobile].some((p) => String(p ?? '').replace(/\D/g, '') === phone)
  return false
}

async function zoho(url: URL, init?: RequestInit): Promise<Response> {
  const method = init?.method ?? 'GET'
  const body = init?.body && typeof init.body === 'string' && init.body.startsWith('{') ? JSON.parse(init.body) : undefined
  if (url.origin === ACCOUNTS) {
    fake.tokenHosts.push(url.origin)
    if (url.pathname === '/oauth/v2/token/revoke') {
      fake.revoked.push(url.searchParams.get('token') ?? '')
      return json({ status: 'success' })
    }
    const p = new URLSearchParams(String(init?.body))
    if (p.get('grant_type') === 'authorization_code') {
      if (p.get('code') !== 'good-code') return json({ error: 'invalid_code' })
      return json({ access_token: 'at-1', refresh_token: 'rt-secret', api_domain: API, token_type: 'Bearer', expires_in: 3600 })
    }
    return json({ access_token: `at-${Date.now()}`, api_domain: API, token_type: 'Bearer', expires_in: 3600 })
  }
  const path = url.pathname.replace('/crm/v8', '')
  fake.calls.push({ method, url: `${method} ${path}`, body })
  if (path === '/org') return json({ org: [{ id: 'org-eu-1', company_name: 'Bodega Demo EU' }] })
  if (path === '/users') return json({ users: [{ full_name: 'Tomás Admin', email: 'admin@demo.eu' }] })
  if (path === '/settings/fields') {
    const mod = url.searchParams.get('module')
    if (mod === 'Deals') return json({ fields: [{ api_name: 'Stage', display_label: 'Stage', data_type: 'picklist', pick_list_values: ['Qualification', 'Negotiation/Review', 'Closed Won', 'Closed Lost'].map((v) => ({ display_value: v, actual_value: v, type: 'used' })) }] })
    const names = mod === 'Leads' ? ['Last_Name', 'First_Name', 'Email', 'Phone', 'Mobile', 'Company', 'Lead_Source'] : ['Last_Name', 'First_Name', 'Email', 'Phone', 'Mobile', 'Lead_Source', 'Account_Name']
    return json({ fields: names.map((n) => ({ api_name: n, display_label: n.replace('_', ' '), data_type: n === 'Lead_Source' ? 'picklist' : 'text', system_mandatory: n === 'Last_Name' })) })
  }
  if (path === '/actions/watch') {
    fake.watch.push({ method, body })
    return json({ watch: [{ code: 'SUCCESS', status: 'success' }] })
  }
  if (path === '/Notes' && method === 'POST') {
    const n = (body as { data: { Note_Content: string; Parent_Id: { module: { api_name: string }; id: string } }[] }).data[0]
    const parent = fake[n.Parent_Id.module.api_name as 'Leads' | 'Contacts'].get(n.Parent_Id.id)
    if (!parent || parent.Converted__s) return json({ data: [{ code: 'INVALID_DATA', status: 'error', message: 'the related id given seems to be invalid', details: { api_name: 'Parent_Id' } }] }, 400)
    fake.notes.push({ module: n.Parent_Id.module.api_name, id: n.Parent_Id.id, content: n.Note_Content })
    return json({ data: [ok(String(++fake.seq))] }, 201)
  }
  const m = /^\/(Leads|Contacts|Deals)(?:\/([^/]+))?(?:\/(.+))?$/.exec(path)
  if (!m) return json({ code: 'INVALID_URL_PATTERN', message: path }, 404)
  const mod = m[1] as 'Leads' | 'Contacts' | 'Deals'
  const store = fake[mod]
  const [, , second, rest] = m
  if (second === 'upsert') {
    const data = (body as { data: Record<string, unknown>[]; duplicate_check_fields: string[] }).data
    return json({ data: data.map((r) => {
      const dup = r.Email ? [...store.values()].find((x) => !x.Converted__s && String(x.Email ?? '').toLowerCase() === String(r.Email).toLowerCase()) : undefined
      if (dup) {
        Object.assign(dup, r)
        return ok(dup.id, 'update')
      }
      const id = String(++fake.seq)
      store.set(id, { ...r, id })
      return ok(id)
    }) })
  }
  if (second === 'search') {
    const found = [...store.values()].filter((r) => !r.Converted__s && matches(r, url.searchParams))
    return found.length ? json({ data: found }) : new Response(null, { status: 204 })
  }
  if (second === 'actions' && (rest === 'add_tags' || rest === 'remove_tags')) {
    const b = body as { tags: { name: string }[]; ids: string[] }
    for (const id of b.ids) {
      const set = fake.tags.get(id) ?? new Set<string>()
      for (const t of b.tags) {
        if (rest === 'add_tags') set.add(t.name)
        else set.delete(t.name)
      }
      fake.tags.set(id, set)
    }
    return json({ data: b.ids.map((id) => ok(id, 'update')) })
  }
  if (rest === 'actions/convert' && mod === 'Leads') {
    const lead = store.get(second!)
    if (!lead) return json({ data: [{ code: 'INVALID_DATA', status: 'error' }] }, 400)
    if (lead.Converted__s) return json({ data: [{ code: 'ID_ALREADY_CONVERTED', status: 'error', message: 'id already converted' }] }, 400)
    fake.converts++
    const cid = String(++fake.seq)
    fake.Contacts.set(cid, { id: cid, Last_Name: lead.Last_Name, Email: lead.Email, Phone: lead.Phone, Mobile: lead.Mobile })
    lead.Converted__s = true
    lead.$converted_detail = { contact: cid }
    return json({ data: [{ code: 'SUCCESS', status: 'success', message: 'success', details: { Contacts: { id: cid, name: lead.Last_Name }, Accounts: null, Deals: null } }] })
  }
  if (second && !rest && method === 'GET') {
    const r = store.get(second)
    return r ? json({ data: [r] }) : new Response(null, { status: 204 })
  }
  if (!second && method === 'GET') {
    const ids = (url.searchParams.get('ids') ?? '').split(',').filter(Boolean)
    const data = ids.length ? ids.map((id) => store.get(id)).filter((r): r is Rec => !!r && !r.Converted__s) : [...store.values()].filter((r) => !r.Converted__s)
    return data.length ? json({ data, info: { more_records: false } }) : new Response(null, { status: 204 })
  }
  if (!second && method === 'PUT') {
    const data = (body as { data: Rec[] }).data
    return json({ data: data.map((r) => {
      const cur = store.get(r.id)
      if (!cur || cur.Converted__s) return { code: 'INVALID_DATA', status: 'error', message: 'the id given seems to be invalid', details: { api_name: 'id' } }
      Object.assign(cur, r)
      return ok(r.id, 'update')
    }) }, 200)
  }
  if (!second && method === 'POST') {
    const data = (body as { data: Record<string, unknown>[] }).data
    return json({ data: data.map((r) => {
      const id = String(++fake.seq)
      store.set(id, { ...r, id })
      return ok(id)
    }) }, 201)
  }
  return json({ code: 'UNHANDLED', message: `${method} ${path}` }, 404)
}

describe.skipIf(!pg)('Zoho CRM integration', async () => {
  if (!pg) return
  process.env.ZOHO_CLIENT_ID = '1000.TESTCLIENT'
  process.env.ZOHO_CLIENT_SECRET = 'test-secret'
  process.env.NEXT_PUBLIC_SITE_URL = 'https://whasalia.test'
  const realFetch = globalThis.fetch
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const u = new URL(href)
    if (u.origin === ACCOUNTS || u.origin === API) return zoho(u, init)
    return realFetch(input, init)
  })

  const { completeZohoConnect, disconnectZoho, saveSettings } = await import('./connection')
  const { processWorkspace, handleNotification, startBackfill } = await import('./sync')
  const { summaryDeps } = await import('./push')
  const { asInbound } = await import('./pull')
  const { ZohoApiError } = await import('./api')
  const prisma = pg.prisma
  const ws = await pg.workspace({ name: 'Zoho A' })
  const other = await pg.workspace({ name: 'Zoho B' })

  const queue = (w = ws.workspaceId) => prisma.zoho_queue.findMany({ where: { workspace_id: w }, orderBy: { created_at: 'asc' } })
  const link = (localId: string, entity = 'contact') => prisma.zoho_links.findFirst({ where: { workspace_id: ws.workspaceId, entity, local_id: localId } })
  const drain = async (w = ws.workspaceId) => {
    for (let i = 0; i < 5; i++) {
      await processWorkspace(w)
      if (!(await prisma.zoho_queue.count({ where: { workspace_id: w, status: 'pending', next_attempt_at: { lte: new Date() } } }))) return
    }
  }

  beforeAll(async () => {
    await prisma.workspaces.update({ where: { id: ws.workspaceId }, data: { timezone: 'America/Lima', locale: 'es' } })
  })
  afterAll(async () => {
    vi.restoreAllMocks()
    await pg.cleanup(ws, other)
  })

  it('rejects an accounts server that is not Zoho (the client secret would leak)', async () => {
    await expect(completeZohoConnect({ workspaceId: ws.workspaceId, userId: ws.userId, code: 'good-code', accountsServer: 'https://accounts.zoho.eu.evil.io', location: 'eu' })).rejects.toBeInstanceOf(ZohoApiError)
    expect(await prisma.zoho_connections.count({ where: { workspace_id: ws.workspaceId } })).toBe(0)
  })

  it('OAuth callback stores the tokens encrypted with the data center of the account', async () => {
    await completeZohoConnect({ workspaceId: ws.workspaceId, userId: ws.userId, code: 'good-code', accountsServer: ACCOUNTS, location: 'eu' })
    const c = await prisma.zoho_connections.findUniqueOrThrow({ where: { workspace_id: ws.workspaceId } })
    expect(c.accounts_server).toBe(ACCOUNTS)
    expect(c.api_domain).toBe(API)
    expect(c.location).toBe('eu')
    expect(c.org_name).toBe('Bodega Demo EU')
    expect(c.user_email).toBe('admin@demo.eu')
    expect(c.refresh_token).not.toContain('rt-secret')
    expect(c.status).toBe('active')
    expect(fake.tokenHosts.every((h) => h === ACCOUNTS)).toBe(true)
    expect((c.meta as { deal_stages?: string[] }).deal_stages).toContain('Negotiation/Review')
    // Default direction is Whasalia → Zoho: no Watch channel.
    expect(fake.watch).toHaveLength(0)
  })

  it('new contacts become Leads in batches of 100, without duplicating existing ones', async () => {
    fake.Leads.set('500', { id: '500', Last_Name: 'Ya existe', Email: 'dup@mail.pe' })
    const rows = Array.from({ length: 150 }, (_, i) => ({ workspace_id: ws.workspaceId, name: `Cliente ${i}`, email: i === 0 ? 'dup@mail.pe' : `c${i}@mail.pe`, phone: `+5198700${String(i).padStart(4, '0')}` }))
    await prisma.contacts.createMany({ data: rows })
    expect((await queue()).filter((q) => q.kind === 'contact')).toHaveLength(150)
    fake.calls = []
    await drain()
    const upserts = fake.calls.filter((c) => c.url === 'POST /Leads/upsert')
    expect(upserts.length).toBe(2)
    expect(upserts.every((c) => (c.body as { data: unknown[]; duplicate_check_fields: string[] }).data.length <= 100)).toBe(true)
    expect((upserts[0].body as { duplicate_check_fields: string[] }).duplicate_check_fields).toEqual(['Email'])
    expect(fake.Leads.size).toBe(150) // 149 new + the existing one updated
    expect(fake.Leads.get('500')!.Last_Name).toBe('Cliente 0')
    expect(await prisma.zoho_links.count({ where: { workspace_id: ws.workspaceId, entity: 'contact', zoho_module: 'Leads' } })).toBe(150)
    expect(await prisma.zoho_queue.count({ where: { workspace_id: ws.workspaceId } })).toBe(0)
  })

  it('edits update the linked Lead; tags go as Zoho tags', async () => {
    const c = await prisma.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Luis', phone: '+51911111111', email: 'luis@mail.pe' } })
    await drain()
    const l = await link(c.id)
    expect(l?.zoho_module).toBe('Leads')
    const tag = await prisma.tags.create({ data: { workspace_id: ws.workspaceId, name: 'VIP' } })
    await prisma.contacts.update({ where: { id: c.id }, data: { name: 'Luis Torres' } })
    await prisma.contact_tags.create({ data: { workspace_id: ws.workspaceId, contact_id: c.id, tag_id: tag.id } })
    await drain()
    expect(fake.Leads.get(l!.zoho_id)!.Last_Name).toBe('Luis Torres')
    expect([...(fake.tags.get(l!.zoho_id) ?? [])]).toEqual(['VIP'])
  })

  it('a Lead converted in Zoho keeps working: the update goes to its Contact', async () => {
    const c = await prisma.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Rosa', phone: '+51922222222', email: 'rosa@mail.pe' } })
    await drain()
    const leadId = (await link(c.id))!.zoho_id
    // Converted by a salesperson in Zoho.
    const cid = String(++fake.seq)
    fake.Contacts.set(cid, { id: cid, Last_Name: 'Rosa', Email: 'rosa@mail.pe' })
    Object.assign(fake.Leads.get(leadId)!, { Converted__s: true, $converted_detail: { contact: cid } })
    await prisma.contacts.update({ where: { id: c.id }, data: { company: 'Florería Rosa' } })
    await drain()
    const l = await link(c.id)
    expect(l).toMatchObject({ zoho_module: 'Contacts', zoho_id: cid })
    expect(fake.Contacts.get(cid)!.Company).toBeUndefined() // Contacts have no Company field
    expect(fake.Contacts.get(cid)!.Last_Name).toBe('Rosa')
  })

  it('a deal of a Lead converts it and goes to Deals with the mapped stage', async () => {
    const c = await prisma.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Pedro', phone: '+51933333333' } })
    await drain()
    const pipe = await prisma.pipelines.create({ data: { workspace_id: ws.workspaceId, name: 'Ventas' } })
    const s1 = await prisma.pipeline_stages.create({ data: { workspace_id: ws.workspaceId, pipeline_id: pipe.id, name: 'Nuevo', position: 0 } })
    const s2 = await prisma.pipeline_stages.create({ data: { workspace_id: ws.workspaceId, pipeline_id: pipe.id, name: 'Negociando', position: 1 } })
    await saveSettings(ws.workspaceId, { stage_map: { [s2.id]: 'Negotiation/Review' } })
    const d = await prisma.deals.create({ data: { workspace_id: ws.workspaceId, pipeline_id: pipe.id, stage_id: s1.id, contact_id: c.id, title: 'Pedido mayorista', value: 2500 } })
    await drain()
    const cl = await link(c.id)
    expect(cl?.zoho_module).toBe('Contacts')
    expect(fake.converts).toBe(1)
    const dl = await link(d.id, 'deal')
    expect(fake.Deals.get(dl!.zoho_id)).toMatchObject({ Deal_Name: 'Pedido mayorista', Stage: 'Qualification', Amount: 2500, Contact_Name: { id: cl!.zoho_id } })
    await prisma.deals.update({ where: { id: d.id }, data: { stage_id: s2.id } })
    await drain()
    expect(fake.Deals.get(dl!.zoho_id)!.Stage).toBe('Negotiation/Review')
  })

  it('closed chat → note with the last message (default)', async () => {
    const c = await prisma.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Marta', phone: '+51944444444' } })
    const conv = await prisma.conversations.create({ data: { workspace_id: ws.workspaceId, contact_id: c.id, status: 'open', channel_type: 'whatsapp', last_message_text: 'Listo, gracias', last_message_at: new Date() } })
    await prisma.conversations.update({ where: { id: conv.id }, data: { status: 'closed', resolved_at: new Date() } })
    await drain()
    const l = await link(c.id)
    const note = fake.notes.find((n) => n.id === l!.zoho_id)
    expect(note?.content).toContain('«Listo, gracias»')
    expect(note?.content).toContain(`https://whasalia.test/inbox?c=${conv.id}`)
  })

  it('option C without credits falls back to option B and says so; with credits it sends the summary', async () => {
    await saveSettings(ws.workspaceId, { conversations: 'ai_summary' })
    const c = await prisma.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Julia', phone: '+51955555555' } })
    const conv = await prisma.conversations.create({ data: { workspace_id: ws.workspaceId, contact_id: c.id, status: 'open', last_message_text: '¿Tienen delivery?', last_message_at: new Date() } })
    const canSpend = vi.spyOn(summaryDeps, 'canSpend').mockResolvedValue(false)
    const summarize = vi.spyOn(summaryDeps, 'summarize')
    await prisma.conversations.update({ where: { id: conv.id }, data: { status: 'closed' } })
    await drain()
    const l = await link(c.id)
    const note = fake.notes.filter((n) => n.id === l!.zoho_id).pop()
    expect(note?.content).toContain('no tiene créditos')
    expect(note?.content).toContain('¿Tienen delivery?')
    expect(summarize).not.toHaveBeenCalled()

    canSpend.mockResolvedValue(true)
    summarize.mockResolvedValue({ summary: { key_points: ['Pregunta por delivery'], customer_intent: 'Comprar', pending: [], next_step: 'Confirmar zona' }, at: new Date().toISOString(), by: ws.userId })
    await prisma.conversations.update({ where: { id: conv.id }, data: { status: 'open' } })
    await prisma.conversations.update({ where: { id: conv.id }, data: { status: 'closed' } })
    await drain()
    const last = fake.notes.filter((n) => n.id === l!.zoho_id).pop()
    expect(last?.content).toContain('• Pregunta por delivery')
    expect(summarize).toHaveBeenCalledTimes(1)
    canSpend.mockRestore()
    summarize.mockRestore()
    await saveSettings(ws.workspaceId, { conversations: 'last_message' })
  })

  it('Zoho → Whasalia: the Watch channel, a verified notification creates and updates contacts, and our own echo is ignored', async () => {
    await saveSettings(ws.workspaceId, { direction: 'both' })
    const conn = await prisma.zoho_connections.findUniqueOrThrow({ where: { workspace_id: ws.workspaceId } })
    expect(fake.watch.at(-1)?.method).toBe('POST')
    const w = (fake.watch.at(-1)!.body as { watch: { events: string[]; token: string; channel_id: number; notify_url: string }[] }).watch[0]
    expect(w.events).toEqual(['Leads.all', 'Contacts.all', 'Deals.all'])
    expect(w.notify_url).toBe('https://whasalia.test/api/integrations/zoho/notify')
    expect(String(w.channel_id)).toBe(conn.channel_id)

    // Wrong token: rejected, nothing queued.
    expect(await handleNotification({ channel_id: Number(conn.channel_id), token: 'nope', module: 'Leads', operation: 'insert', ids: ['1'] })).toMatchObject({ ok: false, reason: 'token' })

    // A Lead created in Zoho.
    const zid = String(++fake.seq)
    fake.Leads.set(zid, { id: zid, First_Name: 'Carla', Last_Name: 'Ríos', Mobile: '+51 966 666 666', Email: 'carla@mail.pe' })
    expect(await handleNotification({ channel_id: Number(conn.channel_id), token: conn.channel_token, module: 'Leads', operation: 'insert', ids: [zid] })).toMatchObject({ ok: true })
    fake.calls = []
    await drain()
    const created = await prisma.contacts.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, email: 'carla@mail.pe' } })
    expect(created).toMatchObject({ name: 'Carla Ríos', phone: '+51966666666' })
    // Applying it did not queue a push back to Zoho.
    expect(fake.calls.some((c) => c.url.startsWith('PUT /Leads') || c.url.startsWith('POST /Leads/upsert'))).toBe(false)
    expect(await prisma.zoho_queue.count({ where: { workspace_id: ws.workspaceId, kind: 'contact' } })).toBe(0)

    // Edited in Zoho → updated here.
    fake.Leads.get(zid)!.Last_Name = 'Ríos Vega'
    await handleNotification({ channel_id: Number(conn.channel_id), token: conn.channel_token, module: 'Leads', operation: 'update', ids: [zid] })
    await drain()
    expect((await prisma.contacts.findUniqueOrThrow({ where: { id: created.id } })).name).toBe('Carla Ríos Vega')

    // Our own push comes back as a notification: nothing is written.
    const mine = await prisma.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Eco', phone: '+51977777777' } })
    await drain()
    const ml = await link(mine.id)
    const before = (await prisma.contacts.findUniqueOrThrow({ where: { id: mine.id } })).updated_at
    await handleNotification({ channel_id: Number(conn.channel_id), token: conn.channel_token, module: 'Leads', operation: 'update', ids: [ml!.zoho_id] })
    await drain()
    expect((await prisma.contacts.findUniqueOrThrow({ where: { id: mine.id } })).updated_at).toEqual(before)
    expect(await prisma.zoho_queue.count({ where: { workspace_id: ws.workspaceId } })).toBe(0)
  })

  it('a Deal stage changed in Zoho moves our deal', async () => {
    const d = await prisma.deals.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, title: 'Pedido mayorista' } })
    const dl = await link(d.id, 'deal')
    fake.Deals.get(dl!.zoho_id)!.Stage = 'Qualification'
    const conn = await prisma.zoho_connections.findUniqueOrThrow({ where: { workspace_id: ws.workspaceId } })
    await handleNotification({ channel_id: Number(conn.channel_id), token: conn.channel_token, module: 'Deals', operation: 'update', ids: [dl!.zoho_id] })
    await drain()
    const after = await prisma.deals.findUniqueOrThrow({ where: { id: d.id }, include: { pipeline_stages: true } })
    // Qualification isn't mapped and no stage has that name: the stage stays; the next mapped one moves it.
    expect(after.pipeline_stages.name).toBe('Negociando')
    fake.Deals.get(dl!.zoho_id)!.Stage = 'Negotiation/Review'
    fake.Deals.get(dl!.zoho_id)!.Amount = 3000
    await prisma.deals.update({ where: { id: d.id }, data: { stage_id: (await prisma.pipeline_stages.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, name: 'Nuevo' } })).id } })
    await drain()
    fake.Deals.get(dl!.zoho_id)!.Stage = 'Negotiation/Review'
    await handleNotification({ channel_id: Number(conn.channel_id), token: conn.channel_token, module: 'Deals', operation: 'update', ids: [dl!.zoho_id] })
    await drain()
    const moved = await prisma.deals.findUniqueOrThrow({ where: { id: d.id }, include: { pipeline_stages: true } })
    expect(moved.pipeline_stages.name).toBe('Negociando')
  })

  it('inbound writes never enqueue outbound work', async () => {
    const c = await asInbound((tx) => tx.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Silencio', phone: '+51988888888' } }))
    expect(await prisma.zoho_queue.count({ where: { workspace_id: ws.workspaceId, ref_id: c.id } })).toBe(0)
  })

  it('workspace isolation: another workspace is never touched', async () => {
    const twin = await prisma.contacts.create({ data: { workspace_id: other.workspaceId, name: 'Gemelo', phone: '+51999999999' } })
    // B has no Zoho: its writes queue nothing.
    expect(await prisma.zoho_queue.count({ where: { workspace_id: other.workspaceId } })).toBe(0)
    const conn = await prisma.zoho_connections.findUniqueOrThrow({ where: { workspace_id: ws.workspaceId } })
    const zid = String(++fake.seq)
    fake.Leads.set(zid, { id: zid, Last_Name: 'Gemelo Zoho', Mobile: '+51999999999' })
    await handleNotification({ channel_id: Number(conn.channel_id), token: conn.channel_token, module: 'Leads', operation: 'insert', ids: [zid] })
    await drain()
    expect((await prisma.contacts.findUniqueOrThrow({ where: { id: twin.id } })).name).toBe('Gemelo')
    expect(await prisma.contacts.count({ where: { workspace_id: ws.workspaceId, phone: '+51999999999' } })).toBe(1)
    expect(await prisma.zoho_links.count({ where: { workspace_id: other.workspaceId } })).toBe(0)
  })

  it('«Sincronizar todo» enqueues existing contacts in pages and finishes', async () => {
    await saveSettings(ws.workspaceId, { direction: 'to_zoho' })
    await startBackfill(ws.workspaceId)
    for (let i = 0; i < 10; i++) {
      await processWorkspace(ws.workspaceId)
      const c = await prisma.zoho_connections.findUniqueOrThrow({ where: { workspace_id: ws.workspaceId } })
      if ((c.backfill as { phase: string }).phase === 'done' && !(await prisma.zoho_queue.count({ where: { workspace_id: ws.workspaceId } }))) break
    }
    const c = await prisma.zoho_connections.findUniqueOrThrow({ where: { workspace_id: ws.workspaceId } })
    expect((c.backfill as { phase: string }).phase).toBe('done')
    expect(c.credits_used).toBeGreaterThan(0)
    expect(await prisma.zoho_queue.count({ where: { workspace_id: ws.workspaceId, status: 'failed' } })).toBe(0)
  })

  it('disconnect revokes the token and stops the sync', async () => {
    await disconnectZoho(ws.workspaceId)
    expect(fake.revoked).toContain('rt-secret')
    expect(await prisma.zoho_connections.count({ where: { workspace_id: ws.workspaceId } })).toBe(0)
    await prisma.contacts.create({ data: { workspace_id: ws.workspaceId, name: 'Después', phone: '+51912121212' } })
    expect(await prisma.zoho_queue.count({ where: { workspace_id: ws.workspaceId } })).toBe(0)
  })
})
