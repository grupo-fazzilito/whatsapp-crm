// Catalog PDF against a real PostgreSQL (product photos served by a fetch stub).
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/catalog/pdf/pdf.int
import { afterAll, describe, expect, it, vi } from 'vitest'
import sharp from 'sharp'
import { renderToBuffer } from '@react-pdf/renderer'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
process.env.COMMERCE_ALLOW_PRIVATE = '1'

const pg = await pgTest()
const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#3b82f6' } }).png().toBuffer()
const webp = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#ef4444' } }).webp().toBuffer()
const fetched: string[] = []
const realFetch = globalThis.fetch
vi.stubGlobal('fetch', async (input: URL | string, init?: RequestInit) => {
  const url = String(input)
  // Only the test photos; anything else (the PDF engine loads its own wasm) goes through.
  if (!url.startsWith('https://img.test/')) return realFetch(input, init)
  fetched.push(url)
  if (url.includes('missing')) return new Response('no', { status: 404 })
  return new Response(new Uint8Array(url.endsWith('.webp') ? webp : png), { status: 200, headers: { 'content-type': 'image/png' } })
})

describe.skipIf(!pg)('catalog PDF', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const { catalogPdfData } = await import('./data')
  const { CatalogDocument } = await import('./document')
  const { normalizePdfConfig } = await import('./config')
  const ws = await workspace({ name: 'Tienda PDF' })
  const wsRow = (await prisma.workspaces.findUniqueOrThrow({ where: { id: ws.workspaceId } })) as never
  afterAll(async () => {
    await cleanup(ws)
    await prisma.$disconnect()
  })

  const ropa = await ws.db.product_categories.create({ data: { workspace_id: ws.workspaceId, name: 'Ropa', sort_order: 1 } })
  const gorros = await ws.db.product_categories.create({ data: { workspace_id: ws.workspaceId, name: 'Gorros', sort_order: 0 } })
  const mk = (name: string, extra: Record<string, unknown>) => ws.db.products.create({ data: { workspace_id: ws.workspaceId, name, price: 50, ...extra }, select: { id: true } })
  const polo = await mk('Polo', { category_id: ropa.id, images: ['https://img.test/polo-1.webp', 'https://img.test/polo-2.png'], compare_at_price: 70, sku: 'P-1', description: '<p>Algodón <b>pima</b></p>' })
  const gorro = await mk('Gorro', { category_id: gorros.id, images: ['https://img.test/missing.png'], track_stock: true, stock: 0 })
  await mk('Oculto', { category_id: ropa.id, is_active: false })
  await ws.db.payment_methods.create({ data: { workspace_id: ws.workspaceId, name: 'Yape', instructions: 'Al 987 654 321', qr_image_url: 'https://img.test/qr.png' } })

  it('builds the data: categories in order, choices applied, broken photos skipped', async () => {
    const cfg = normalizePdfConfig({ layout: '1', show: { sku: true }, items: { [polo.id]: { image: 'https://img.test/polo-2.png', gallery: ['https://img.test/polo-1.webp'], note: 'Envío gratis' } } })
    const d = await catalogPdfData(ws.db, wsRow, cfg)
    expect(d.sections.map((s) => s.title)).toEqual(['Gorros', 'Ropa'])
    const p = d.sections[1].products[0]
    expect(p).toMatchObject({ name: 'Polo', sku: 'P-1', description: 'Algodón pima', note: 'Envío gratis' })
    expect(p.price).toContain('50')
    expect(p.compare_at).toContain('70')
    expect(p.image).toMatch(/^data:image\/jpeg;base64,/) // no transparency → JPEG
    expect(p.gallery).toHaveLength(1)
    expect(d.sections[0].products[0].image).toBeNull()
    expect(d.payments?.list).toEqual([expect.objectContaining({ name: 'Yape', qr: expect.stringMatching(/^data:image/) })])
    expect(d.total).toBe(2)
    const pdf = await renderToBuffer(<CatalogDocument data={d} design="showcase" layout="1" />)
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
  })

  it('filters: in stock only, chosen products in their order, notes only with room', async () => {
    let d = await catalogPdfData(ws.db, wsRow, normalizePdfConfig({ products: { only_in_stock: true } }))
    expect(d.sections.flatMap((s) => s.products.map((p) => p.name))).toEqual(['Polo'])
    d = await catalogPdfData(ws.db, wsRow, normalizePdfConfig({ layout: '6', products: { scope: 'selected', ids: [gorro.id, polo.id] }, items: { [polo.id]: { note: 'x' } } }))
    expect(d.sections).toHaveLength(1)
    expect(d.sections[0].products.map((p) => p.name)).toEqual(['Gorro', 'Polo'])
    expect(d.sections[0].products[1].note).toBeNull()
    d = await catalogPdfData(ws.db, wsRow, normalizePdfConfig({ show: { price: false }, payments: { mode: 'none' }, cover: { mode: 'none' } }))
    expect(d.sections[0].products[0].price).toBeNull()
    expect(d.payments).toBeNull()
    expect(d.cover).toBeNull()
  })
})
