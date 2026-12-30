// SUNAT receipts against a real PostgreSQL, with api-sunat faked:
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/billing/sunat
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))
type Mail = { to: string; subject: string; text: string; html?: string; attachments?: { filename: string; content: Buffer; inlineId?: string }[] }
const sent = vi.hoisted(() => [] as Mail[])
vi.mock('@/lib/email/send', () => ({ sendEmail: async (m: Mail) => { sent.push(m); return { delivered: true } } }))

const pg = await pgTest()

describe.skipIf(!pg)('SUNAT receipts on PostgreSQL', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  process.env.ENCRYPTION_KEY ||= 'test-encryption-key-for-int-tests'
  const { encrypt } = await import('@/lib/whatsapp/encryption')
  const { setPlatformSetting } = await import('@/lib/platform/settings')
  const receipts = await import('./receipts')
  const { forgetSunatTokens } = await import('./client')
  let production = false
  let a: Awaited<ReturnType<typeof workspace>>
  let previous: unknown = null

  // Fake api-sunat: answers by path; `sendAnswer` decides what SUNAT says.
  const calls: { method: string; path: string; body: unknown; auth: string | null }[] = []
  let sendAnswer: () => { status: number; body: unknown } = () => ({ status: 200, body: { success: true, data: { estado_sunat: 'ACEPTADO', respuesta_sunat: JSON.stringify({ code: '0', description: 'La Boleta numero B001-1, ha sido aceptada' }) } } })
  let nextId = 100
  const docs = new Map<number, Record<string, unknown>>()
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  const fakeFetch = vi.fn(async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    const path = url.pathname.replace(/^\/api/, '')
    const body = init?.body ? JSON.parse(String(init.body)) : null
    calls.push({ method: init?.method ?? 'GET', path, body, auth: new Headers(init?.headers).get('authorization') })
    if (path === '/auth/login') return json(200, { access_token: 'tok-1', token_type: 'Bearer' })
    if (/^\/v1\/companies\/\d+\/sunat$/.test(path)) return json(200, { data: { ruc: '20123456789', modo_produccion: production } })
    if (/^\/v1\/(boletas|invoices)$/.test(path)) {
      const id = nextId++
      const total = (body.detalles as { mto_valor_unitario: number }[]).reduce((s, d) => s + Math.round(d.mto_valor_unitario * 100) + Math.floor((Math.round(d.mto_valor_unitario * 100) * 18 + 50) / 100), 0)
      const base = (body.detalles as { mto_valor_unitario: number }[]).reduce((s, d) => s + Math.round(d.mto_valor_unitario * 100), 0)
      docs.set(id, {
        id, tipo_documento: path.endsWith('invoices') ? '01' : '03', serie: body.serie, correlativo: String(id).padStart(6, '0'), fecha_emision: `${body.fecha_emision}T00:00:00.000000Z`, moneda: 'PEN',
        mto_oper_gravadas: (base / 100).toFixed(2), mto_igv: ((total - base) / 100).toFixed(2), mto_imp_venta: (total / 100).toFixed(2), codigo_hash: 'hash123=',
        detalles: (body.detalles as { descripcion: string; mto_valor_unitario: number }[]).map((d) => ({ descripcion: d.descripcion, cantidad: 1, mto_valor_unitario: d.mto_valor_unitario })),
        client: body.client,
        company: { ruc: '20616065484', razon_social: 'GRUPO FAZZILITO E.I.R.L.', nombre_comercial: 'Whasalia', direccion: 'Av. Daniel Alcides Carrión 1886', web: 'https://whasalia.com' },
      })
      return json(201, { success: true, data: { id, serie: body.serie, correlativo: String(id).padStart(6, '0'), mto_imp_venta: (total / 100).toFixed(2) } })
    }
    if (path.endsWith('/send-sunat')) {
      const r = sendAnswer()
      return json(r.status, r.body)
    }
    if (path.endsWith('/generate-pdf')) return json(200, { data: { pdf_path: 'x.pdf', format: 'A4' } })
    const doc = /^\/v1\/(boletas|invoices)\/(\d+)$/.exec(path)
    if (doc && (init?.method ?? 'GET') === 'GET') return docs.has(Number(doc[2])) ? json(200, { success: true, data: docs.get(Number(doc[2])) }) : json(404, { message: 'not found' })
    if (path.endsWith('/download-xml')) return new Response('<Invoice/>', { status: 200, headers: { 'Content-Type': 'application/xml' } })
    if (path.endsWith('/download-pdf')) return new Response('%PDF-1.4 fake', { status: 200, headers: { 'Content-Type': 'application/pdf' } })
    return json(404, { message: 'not found' })
  })

  const invoice = async (id: string, cents: number, at = new Date()) =>
    prisma.subscription_invoices.create({ data: { invoice_id: id, workspace_id: a.workspaceId, reason: 'subscription_cycle', tokens: 2000, amount_cents: cents, currency: 'PEN', created_at: at, period_start: at, period_end: new Date(at.getTime() + 30 * 86_400_000) } })

  beforeAll(async () => {
    previous = (await prisma.platform_settings.findUnique({ where: { key: 'sunat' } }))?.value ?? null
    a = await workspace({ name: 'Sunat Biz' })
    const payer = { doc_type: 1, doc_number: '12345678', legal_name: 'Ana Pérez', email: 'ana@example.com', address: 'Av. Lima 123', city: 'Lima', phone: '999888777' }
    await prisma.billing_accounts.upsert({ where: { workspace_id: a.workspaceId }, create: { workspace_id: a.workspaceId, ...payer }, update: payer })
    await setPlatformSetting('sunat', { enabled: true, url: 'https://sunat.test', email: 'w@test.local', password: encrypt('password-1'), company_id: 7, branch_id: 8, since: new Date(Date.now() - 60_000).toISOString() }, null)
    vi.stubGlobal('fetch', fakeFetch)
  })
  beforeEach(() => {
    calls.length = 0
    sent.length = 0
    forgetSunatTokens()
    receipts.forgetSunatMode()
    production = false
  })
  afterAll(async () => {
    vi.unstubAllGlobals()
    if (previous) await setPlatformSetting('sunat', previous as object, null)
    else await prisma.platform_settings.deleteMany({ where: { key: 'sunat' } })
    await cleanup(a)
    await prisma.$disconnect()
  })

  it('a charge gets its boleta: created, sent, accepted, mailed and downloadable', async () => {
    await invoice('chr_sunat_ok', 3990)
    await receipts.queueReceipt('chr_sunat_ok')
    const r = await prisma.sunat_receipts.findUniqueOrThrow({ where: { invoice_id: 'chr_sunat_ok' } })
    expect(r).toMatchObject({ kind: 'boleta', serie: 'B001', status: 'accepted', sunat_code: '0', total_cents: 3990, attempts: 1 })
    expect(r.numero).toBeGreaterThan(0)
    expect(calls.map((c) => `${c.method} ${c.path.replace(/\/\d+(\/|$)/, '/:id$1')}`)).toEqual([
      'POST /auth/login', 'POST /v1/boletas', 'POST /v1/boletas/:id/send-sunat',
      // The email: the document, its PDF (A5) and XML.
      'GET /v1/boletas/:id', 'POST /v1/boletas/:id/generate-pdf', 'GET /v1/boletas/:id/download-pdf', 'GET /v1/boletas/:id/download-xml',
    ])
    expect(calls[1].auth).toBe('Bearer tok-1')
    expect(calls[1].body).toMatchObject({ company_id: 7, branch_id: 8, client: { tipo_documento: '1', numero_documento: '12345678' }, detalles: [{ mto_valor_unitario: 33.81 }] })
    expect(sent).toHaveLength(1)
    const number = `B001-${String(r.numero).padStart(8, '0')}`
    expect(sent[0]).toMatchObject({ to: 'ana@example.com', subject: `Boleta electrónica ${number} · Whasalia` })
    // The boleta itself is in the email, with the QR inline and the PDF and XML attached.
    expect(sent[0].html).toContain('BOLETA DE VENTA ELECTRÓNICA')
    expect(sent[0].html).toContain('Ana Pérez')
    expect(sent[0].html).toContain('S/ 39.90')
    expect(sent[0].html).toContain('TREINTA Y NUEVE CON 90/100 SOLES')
    expect(sent[0].html).toContain('cid:receipt-qr')
    expect(sent[0].attachments?.map((x) => [x.filename, x.inlineId ?? null])).toEqual([['qr.png', 'receipt-qr'], [`${number}.pdf`, null], [`${number}.xml`, null]])
    expect(sent[0].attachments?.[0].content.subarray(1, 4).toString()).toBe('PNG')

    const file = await receipts.receiptFile(a.workspaceId, 'chr_sunat_ok', 'pdf')
    expect(await file?.text()).toBe('%PDF-1.4 fake')
    // Another business can't download it.
    expect(await receipts.receiptFile('00000000-0000-0000-0000-000000000000', 'chr_sunat_ok', 'pdf')).toBeNull()
    // Queuing again does nothing.
    await receipts.queueReceipt('chr_sunat_ok')
    expect(calls.filter((c) => c.path === '/v1/boletas')).toHaveLength(1)
  })

  it('SUNAT down → error, retried by the cron from the send step only', async () => {
    sendAnswer = () => ({ status: 400, body: { success: false, message: 'Error al enviar a SUNAT: timeout', data: { estado_sunat: 'RECHAZADO', respuesta_sunat: JSON.stringify({ code: 'EXCEPTION', message: 'timeout' }) } } })
    await invoice('chr_sunat_down', 5480)
    await receipts.queueReceipt('chr_sunat_down')
    let r = await prisma.sunat_receipts.findUniqueOrThrow({ where: { invoice_id: 'chr_sunat_down' } })
    expect(r.status).toBe('error')
    expect(r.remote_id).not.toBeNull()
    expect(new Date(r.next_try_at).getTime()).toBeGreaterThan(Date.now())

    // Not due yet: the cron leaves it alone.
    calls.length = 0
    await receipts.runSunatReceipts()
    expect(calls.some((c) => c.path.includes(r.remote_id!))).toBe(false)

    sendAnswer = () => ({ status: 200, body: { success: true, data: { estado_sunat: 'ACEPTADO', respuesta_sunat: JSON.stringify({ code: '0', description: 'ok' }) } } })
    await prisma.sunat_receipts.update({ where: { invoice_id: 'chr_sunat_down' }, data: { next_try_at: new Date(Date.now() - 1000) } })
    calls.length = 0
    await receipts.runSunatReceipts()
    r = await prisma.sunat_receipts.findUniqueOrThrow({ where: { invoice_id: 'chr_sunat_down' } })
    expect(r.status).toBe('accepted')
    expect(calls.filter((c) => c.path === '/v1/boletas')).toHaveLength(0)
  })

  it('SUNAT rejects → rejected; «Reintentar» issues a new document', async () => {
    sendAnswer = () => ({ status: 400, body: { success: false, message: 'Error al enviar a SUNAT', data: { estado_sunat: 'RECHAZADO', respuesta_sunat: JSON.stringify({ code: '2017', message: 'El numero de documento de identidad del receptor debe ser RUC' }) } } })
    await invoice('chr_sunat_rej', 3990)
    await receipts.queueReceipt('chr_sunat_rej')
    const r = await prisma.sunat_receipts.findUniqueOrThrow({ where: { invoice_id: 'chr_sunat_rej' } })
    expect(r).toMatchObject({ status: 'rejected', sunat_code: '2017' })

    sendAnswer = () => ({ status: 200, body: { success: true, data: { estado_sunat: 'ACEPTADO', respuesta_sunat: JSON.stringify({ code: '0' }) } } })
    await receipts.retryReceipt('chr_sunat_rej')
    const again = await prisma.sunat_receipts.findUniqueOrThrow({ where: { invoice_id: 'chr_sunat_rej' } })
    expect(again.status).toBe('accepted')
    expect(again.remote_id).not.toBe(r.remote_id)
  })

  it('a charge without billing details waits; old charges and SUNAT off get nothing', async () => {
    await prisma.billing_accounts.update({ where: { workspace_id: a.workspaceId }, data: { doc_number: null } })
    await invoice('chr_sunat_noacct', 3990)
    await receipts.queueReceipt('chr_sunat_noacct')
    expect(await prisma.sunat_receipts.findUniqueOrThrow({ where: { invoice_id: 'chr_sunat_noacct' } })).toMatchObject({ status: 'error', remote_id: null })
    await prisma.billing_accounts.update({ where: { workspace_id: a.workspaceId }, data: { doc_number: '12345678' } })

    await invoice('chr_sunat_old', 3990, new Date(Date.now() - 10 * 86_400_000))
    await receipts.queueReceipt('chr_sunat_old')
    expect(await prisma.sunat_receipts.findUnique({ where: { invoice_id: 'chr_sunat_old' } })).toBeNull()
  })

  it('a Culqi sandbox charge gets its receipt only while SUNAT is in beta', async () => {
    production = true
    await invoice('chr_test_sunatprod', 3990)
    await receipts.queueReceipt('chr_test_sunatprod')
    expect(await prisma.sunat_receipts.findUnique({ where: { invoice_id: 'chr_test_sunatprod' } })).toBeNull()
    await receipts.runSunatReceipts()
    expect(await prisma.sunat_receipts.findUnique({ where: { invoice_id: 'chr_test_sunatprod' } })).toBeNull()
    expect(calls.some((c) => /\/v1\/(boletas|invoices)$/.test(c.path))).toBe(false)

    receipts.forgetSunatMode()
    production = false
    await invoice('chr_test_sunatbeta', 3990)
    await receipts.queueReceipt('chr_test_sunatbeta')
    expect(await prisma.sunat_receipts.findUniqueOrThrow({ where: { invoice_id: 'chr_test_sunatbeta' } })).toMatchObject({ status: 'accepted' })
  })

  it('Facturación Perú lists the month\'s charges with their receipt, and «Emitir» only after SUNAT was on', async () => {
    const { peruInvoices } = await import('./admin-list')
    const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7)
    const { rows, enabled } = await peruInvoices(month)
    expect(enabled).toBe(true)
    const mine = new Map(rows.filter((r) => r.workspace_id === a.workspaceId).map((r) => [r.invoice_id, r]))
    expect(mine.get('chr_sunat_ok')).toMatchObject({ status: 'accepted', kind: 'boleta', business: 'Sunat Biz', amount_cents: 3990, can_retry: false, customer: { doc_number: '12345678', name: 'Ana Pérez' } })
    expect(mine.get('chr_sunat_ok')?.number).toMatch(/^B001-\d+$/)
    expect(mine.get('chr_sunat_noacct')).toMatchObject({ status: 'error', can_retry: true, test: false })
    expect(mine.get('chr_test_sunatprod')).toMatchObject({ status: 'none', test: true, can_retry: true })
  })
})
