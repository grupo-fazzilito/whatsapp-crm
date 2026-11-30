// Store sync and Nubefact against a real PostgreSQL, with the store and
// Nubefact simulated (fetch stub).
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/commerce/commerce.int
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
process.env.COMMERCE_ALLOW_PRIVATE = '1'

const pg = await pgTest()

type Handler = (url: URL, init: RequestInit) => { status?: number; body: unknown; headers?: Record<string, string> }
let handler: Handler = () => ({ status: 404, body: {} })
const calls: { url: string; body: unknown; auth: string | null }[] = []

vi.stubGlobal('fetch', async (input: URL | string, init: RequestInit = {}) => {
  const url = new URL(String(input))
  const headers = new Headers(init.headers)
  calls.push({ url: url.toString(), body: init.body ? JSON.parse(String(init.body)) : null, auth: headers.get('authorization') })
  const r = handler(url, init)
  return new Response(JSON.stringify(r.body), { status: r.status ?? 200, headers: { 'content-type': 'application/json', ...(r.headers ?? {}) } })
})

describe.skipIf(!pg)('business integrations', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const { connectIntegration } = await import('./store')
  const { syncOrders, syncProducts } = await import('./sync')
  const { issueInvoice } = await import('./nubefact')
  const ws = await workspace({ name: 'Tienda Woo' })
  const wsRow = (await prisma.workspaces.findUniqueOrThrow({ where: { id: ws.workspaceId } })) as never
  afterAll(async () => {
    await cleanup(ws)
    await prisma.$disconnect()
  })
  beforeEach(() => {
    calls.length = 0
  })

  let products: Record<string, unknown>[] = [
    { id: 1, name: 'Polo', status: 'publish', type: 'simple', price: '39.90', regular_price: '39.90', manage_stock: true, stock_quantity: 5, images: [{ src: 'https://shop.test/1.jpg' }], permalink: 'https://shop.test/polo' },
    { id: 2, name: 'Gorra', status: 'publish', type: 'variable', price: '25', manage_stock: false, stock_status: 'instock', images: [] },
  ]
  let orderStatus = 'processing'
  const woo: Handler = (url) => {
    const p = url.pathname
    if (p.endsWith('/wp-json/')) return { body: { name: 'Mi Tienda' } }
    if (p.endsWith('/products/2/variations')) return { body: [{ id: 21, attributes: [{ option: 'Negra' }], price: '25', manage_stock: true, stock_quantity: 2 }] }
    if (p.endsWith('/products')) return { body: url.searchParams.get('per_page') === '1' ? products.slice(0, 1) : products, headers: { 'x-wp-totalpages': '1' } }
    if (p.endsWith('/orders'))
      return {
        body: [{ id: 500, number: '500', status: orderStatus, currency: 'PEN', total: '89.80', shipping_total: '10', discount_total: '0', date_created_gmt: '2026-11-29T10:00:00', date_paid: '2026-11-29T10:01:00', billing: { first_name: 'Ana', last_name: 'Pérez', phone: '987 654 321', email: 'ana@x.pe' }, shipping: { address_1: 'Av. Larco 1', city: 'Lima' }, line_items: [{ name: 'Polo', quantity: 2, total: '79.80', total_tax: '0', product_id: 1 }] }],
        headers: { 'x-wp-totalpages': '1' },
      }
    return { status: 404, body: {} }
  }

  it('rejects bad keys without saving', async () => {
    handler = () => ({ status: 401, body: { code: 'woocommerce_rest_cannot_view' } })
    const r = await connectIntegration(wsRow, 'woocommerce', { url: 'shop.test', consumer_key: 'ck', consumer_secret: 'cs' }, ws.userId)
    expect(r).toMatchObject({ ok: false, error: 'auth' })
    expect(await prisma.business_integrations.count({ where: { workspace_id: ws.workspaceId } })).toBe(0)
  })

  it('connects WooCommerce, syncs products (with variants) and turns off the ones gone', async () => {
    handler = woo
    const r = await connectIntegration(wsRow, 'woocommerce', { url: 'shop.test', consumer_key: 'ck_1', consumer_secret: 'cs_1' }, ws.userId)
    expect(r).toMatchObject({ ok: true, name: 'Mi Tienda' })
    if (!r.ok) return
    expect(r.integration.secrets_set).toEqual(['consumer_key', 'consumer_secret'])
    expect(JSON.stringify(r.integration)).not.toContain('cs_1')
    const row = await prisma.business_integrations.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, provider: 'woocommerce' } })
    expect(row.secrets).not.toContain('cs_1')
    expect(calls.some((c) => c.auth === `Basic ${Buffer.from('ck_1:cs_1').toString('base64')}`)).toBe(true)

    expect(await syncProducts(row.id)).toMatchObject({ created: 2, updated: 0, missing: 0 })
    const polo = await prisma.products.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, external_source: 'woocommerce', external_id: '1' } })
    expect(polo).toMatchObject({ name: 'Polo', stock: 5, track_stock: true, external_url: 'https://shop.test/polo', is_active: true })
    expect(Number(polo.price)).toBe(39.9)
    const gorra = await prisma.products.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, external_id: '2' }, include: { product_variants: true } })
    expect(gorra.product_variants.map((v) => [v.name, v.stock])).toEqual([['Negra', 2]])

    products = products.slice(0, 1).map((p) => ({ ...p, stock_quantity: 3 }))
    expect(await syncProducts(row.id)).toMatchObject({ created: 0, updated: 1, missing: 1 })
    expect((await prisma.products.findFirstOrThrow({ where: { id: gorra.id } })).is_active).toBe(false)
    expect((await prisma.products.findFirstOrThrow({ where: { id: polo.id } })).stock).toBe(3)
  })

  it('imports orders with their contact, silently, and updates their status later', async () => {
    handler = woo
    const row = await prisma.business_integrations.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, provider: 'woocommerce' } })
    expect(await syncOrders(row.id)).toMatchObject({ created: 1 })
    const order = await prisma.orders.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, external_source: 'woocommerce', external_id: '500' }, include: { order_items: true, contacts: true } })
    expect(order).toMatchObject({ status: 'confirmed', payment_status: 'paid', source: 'external', customer_phone: '+51987654321' })
    expect(Number(order.total)).toBe(89.8)
    expect(order.contacts?.phone).toBe('+51987654321')
    expect(order.order_items[0]).toMatchObject({ name: 'Polo', quantity: 2 })
    expect(order.order_items[0].product_id).not.toBeNull()
    expect(await prisma.messages.count({ where: { workspace_id: ws.workspaceId } })).toBe(0)

    orderStatus = 'completed'
    expect(await syncOrders(row.id)).toMatchObject({ created: 0, updated: 1 })
    expect((await prisma.orders.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('delivered')
    expect(await syncOrders(row.id)).toMatchObject({ created: 0, updated: 0, skipped: 1 })
  })

  it('issues a boleta through Nubefact, skipping a number already used there', async () => {
    let used = false
    handler = (url, init) => {
      const body = JSON.parse(String(init.body ?? '{}'))
      if (body.operacion === 'consultar_comprobante') return { status: 400, body: { errors: 'El documento no existe', codigo: 24 } }
      if (!used) {
        used = true
        return { status: 400, body: { errors: 'Este documento ya existe en NubeFacT', codigo: 23 } }
      }
      return { body: { tipo_de_comprobante: 2, serie: body.serie, numero: body.numero, enlace: 'https://www.nubefact.com/cpe/abc', aceptada_por_sunat: true, sunat_description: 'La Boleta numero B001-2, ha sido aceptada' } }
    }
    const conn = await connectIntegration(wsRow, 'nubefact', { route: 'https://api.nubefact.test/api/v1/xyz', token: 'tok', serie_boleta: 'B001', serie_factura: 'F001' }, ws.userId)
    expect(conn.ok).toBe(true)
    expect(calls[0].auth).toBe('tok')

    const order = await prisma.orders.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, external_id: '500' } })
    const r = await issueInvoice({ workspace: wsRow, orderId: order.id, userId: ws.userId, docType: 'boleta', customer: { docType: '1', docNumber: '41920371', name: 'Ana Pérez', address: null, email: null }, sendToCustomer: true })
    expect(r).toMatchObject({ ok: true, invoice: { serie: 'B001', numero: 2, status: 'accepted', pdf_url: 'https://www.nubefact.com/cpe/abc.pdf' } })
    const issued = calls.filter((c) => (c.body as { operacion?: string })?.operacion === 'generar_comprobante')
    expect(issued.map((c) => (c.body as { numero: number }).numero)).toEqual([1, 2])
    const last = issued[1].body as { total: number; items: { total: number }[] }
    expect(last.total).toBe(89.8)
    expect(last.items.map((i) => i.total)).toEqual([79.8, 10])
    const cfg = (await prisma.business_integrations.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, provider: 'nubefact' } })).config as Record<string, unknown>
    expect(cfg.next_boleta).toBe(3)
    expect(cfg.auth_style).toBe('raw')

    const bad = await issueInvoice({ workspace: wsRow, orderId: order.id, userId: ws.userId, docType: 'factura', customer: { docType: '1', docNumber: '41920371', name: 'Ana', address: null, email: null }, sendToCustomer: false })
    expect(bad).toMatchObject({ ok: false, error: 'invalid' })
  })
})
