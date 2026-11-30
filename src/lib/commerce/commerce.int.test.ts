// Store sync against a real PostgreSQL, with the store simulated (fetch stub).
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
  const { pushOrderToStore, pushPendingOrders, syncOrders, syncProducts } = await import('./sync')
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

  it('sends Whasalia orders to WooCommerce: by button, automatically on confirm, once', async () => {
    const created: Record<string, unknown>[] = []
    let canWrite = false
    handler = (url, init) => {
      if (init.method === 'POST' && url.pathname.endsWith('/orders')) {
        if (!canWrite) return { status: 401, body: { code: 'woocommerce_rest_cannot_create' } }
        const body = JSON.parse(String(init.body))
        created.push(body)
        return { status: 201, body: { id: 900 + created.length, number: String(900 + created.length) } }
      }
      if (url.pathname.endsWith('/orders')) return { body: created.map((c, i) => ({ id: 901 + i, number: String(901 + i), status: 'completed', total: '0', line_items: [], billing: {}, shipping: {} })), headers: { 'x-wp-totalpages': '1' } }
      return woo(url, init)
    }
    const db = pg.tenantDb(ws.workspaceId)
    const polo = await prisma.products.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, external_source: 'woocommerce', external_id: '1' } })
    const mk = (status: string, payment = 'unpaid') =>
      db.orders.create({
        data: { workspace_id: ws.workspaceId, status, payment_status: payment, source: 'ai', currency: 'PEN', customer_name: 'Luis Díaz', customer_phone: '+51911222333', subtotal: 79.8, delivery_fee: 10, total: 89.8, order_items: { create: [{ workspace_id: ws.workspaceId, name: 'Polo', quantity: 2, unit_price: 39.9, total: 79.8, product_id: polo.id }, { workspace_id: ws.workspaceId, name: 'Envoltura', quantity: 1, unit_price: 5, total: 5 }] } },
        select: { id: true },
      })

    // Read-only key: a clear error, and the order is marked so the cron doesn't retry it forever.
    const first = await mk('pending')
    expect(await pushOrderToStore(ws.workspaceId, first.id)).toMatchObject({ ok: false, error: 'auth' })
    expect((await prisma.orders.findUniqueOrThrow({ where: { id: first.id } })).external_source).toBe('woocommerce:failed')

    canWrite = true
    expect(await pushOrderToStore(ws.workspaceId, first.id)).toMatchObject({ ok: true, externalId: '901' })
    expect(created[0]).toMatchObject({ status: 'pending', set_paid: false, currency: 'PEN', billing: { first_name: 'Luis', last_name: 'Díaz', phone: '+51911222333' }, shipping_lines: [{ total: '10.00' }] })
    expect(created[0].line_items).toEqual([
      { product_id: 1, quantity: 2, subtotal: '79.80', total: '79.80' },
      { name: 'Envoltura', quantity: 1, subtotal: '5.00', total: '5.00' },
    ])
    expect(await pushOrderToStore(ws.workspaceId, first.id)).toMatchObject({ ok: true, already: true })
    expect(created).toHaveLength(1)

    // Automatic on confirm: only orders made after it was turned on, confirmed or paid.
    await connectIntegration(wsRow, 'woocommerce', { url: 'shop.test', push_orders: 'on_confirm' }, ws.userId)
    const row = await prisma.business_integrations.findFirstOrThrow({ where: { workspace_id: ws.workspaceId, provider: 'woocommerce' } })
    expect((row.config as Record<string, unknown>).push_since).toEqual(expect.any(String))
    const pending = await mk('pending')
    const paid = await mk('pending', 'paid')
    expect(await pushPendingOrders(row.id)).toEqual({ sent: 1, failed: 0 })
    expect(created[1]).toMatchObject({ status: 'processing', set_paid: true })
    expect((await prisma.orders.findUniqueOrThrow({ where: { id: paid.id } })).external_id).toBe('902')
    expect((await prisma.orders.findUniqueOrThrow({ where: { id: pending.id } })).external_id).toBeNull()

    // The store's progress comes back with the order import.
    await syncOrders(row.id)
    expect((await prisma.orders.findUniqueOrThrow({ where: { id: paid.id } })).status).toBe('delivered')
    expect((await prisma.orders.findUniqueOrThrow({ where: { id: paid.id } })).source).toBe('ai')
  })
})
