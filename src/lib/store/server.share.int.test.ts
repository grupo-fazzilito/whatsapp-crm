// productInStore (what the AI agent may link to) against a real PostgreSQL.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/store/server.share.int
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const pg = await pgTest()

describe.skipIf(!pg)('productInStore', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const { productInStore } = await import('./server')
  const { resolveShareLink } = await import('@/lib/ai/share-link')
  const ws = await workspace({ name: 'Tienda Links' })
  afterAll(async () => {
    await cleanup(ws)
    await prisma.$disconnect()
  })
  const row = await prisma.workspaces.findUniqueOrThrow({ where: { id: ws.workspaceId }, select: { id: true, slug: true, currency: true, settings: true } })
  const shown = await ws.db.products.create({ data: { workspace_id: ws.workspaceId, name: 'Taza', price: 20, currency: row.currency }, select: { id: true } })
  const inactive = await ws.db.products.create({ data: { workspace_id: ws.workspaceId, name: 'Vieja', price: 20, is_active: false }, select: { id: true } })
  const noPrice = await ws.db.products.create({ data: { workspace_id: ws.workspaceId, name: 'Consultar', price: null }, select: { id: true } })

  it('only products the store page shows', async () => {
    expect(await productInStore(row, shown.id)).toEqual({ name: 'Taza' })
    expect(await productInStore(row, inactive.id)).toBeNull()
    expect(await productInStore(row, noPrice.id)).toBeNull()
    expect(await productInStore(row, 'not-a-uuid')).toBeNull()
  })

  it('links a product of a published store', async () => {
    const pub = { ...row, settings: { ...(row.settings as object), store: { enabled: true } } }
    const r = await resolveShareLink(pub, { kind: 'product', product_id: shown.id }, 'https://whasalia.com', productInStore)
    expect(r).toEqual({ url: `https://whasalia.com/tienda/${row.slug}/producto/${shown.id}`, name: 'Taza' })
    expect(await resolveShareLink(row, { kind: 'product', product_id: shown.id }, 'https://whasalia.com', productInStore)).toBeNull()
  })
})
