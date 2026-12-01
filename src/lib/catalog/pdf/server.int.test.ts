// The stored catalog PDF (built ahead, rebuilt on change, uploaded file) against a real PostgreSQL.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/catalog/pdf/server.int
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const dir = mkdtempSync(path.join(os.tmpdir(), 'catalog-pdf-'))
process.env.STORAGE_DIR = dir
process.env.STORAGE_DRIVER = 'local'

const pg = await pgTest()

describe.skipIf(!pg)('stored catalog PDF', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const { buildCatalogPdf, currentCatalogPdf, currentCatalogPdfBytes, patchCatalogFile } = await import('./server')
  const { downloadObject, uploadObject } = await import('@/lib/storage')
  const { catalogShare } = await import('../share')
  const ws = await workspace({ name: 'Tienda Archivo' })
  afterAll(async () => {
    await cleanup(ws)
    await prisma.$disconnect()
    rmSync(dir, { recursive: true, force: true })
  })
  const product = await ws.db.products.create({ data: { workspace_id: ws.workspaceId, name: 'Taza', price: 20 }, select: { id: true } })

  it('builds once, serves the stored copy, rebuilds after a change', async () => {
    const first = await currentCatalogPdf(ws.workspaceId)
    expect(first).toMatchObject({ kind: 'design', fresh: true })
    const bytes = await downloadObject('catalog', first!.path)
    expect(bytes.body.subarray(0, 4).toString()).toBe('%PDF')

    expect(await currentCatalogPdf(ws.workspaceId)).toEqual(first)

    await ws.db.products.update({ where: { id: product.id }, data: { price: 25 } })
    const stale = await currentCatalogPdf(ws.workspaceId)
    expect(stale).toMatchObject({ path: first!.path, fresh: false })
    const rebuilt = await buildCatalogPdf(ws.workspaceId)
    expect(rebuilt!.path).not.toBe(first!.path)
    await expect(downloadObject('catalog', first!.path)).rejects.toThrow()
    expect(await currentCatalogPdf(ws.workspaceId)).toMatchObject({ path: rebuilt!.path, fresh: true })
  })

  it('a lost stored copy is built again', async () => {
    const cur = await currentCatalogPdf(ws.workspaceId)
    rmSync(path.join(dir, 'catalog', cur!.path))
    const got = await currentCatalogPdfBytes(ws.workspaceId)
    expect(got!.body.subarray(0, 4).toString()).toBe('%PDF')
  })

  it('the uploaded PDF wins while chosen, and the agent decision follows the settings', async () => {
    const p = `${ws.workspaceId}/catalog-pdf/upload-test.pdf`
    await uploadObject('catalog', p, Buffer.from('%PDF-1.4 own'), 'application/pdf', { upsert: true })
    await patchCatalogFile(ws.workspaceId, { source: 'upload', agent: true, upload: { path: p, name: 'mio.pdf', size: 12, at: '' } })
    expect(await currentCatalogPdf(ws.workspaceId)).toEqual({ path: p, kind: 'upload', fresh: true })
    let row = await prisma.workspaces.findUniqueOrThrow({ where: { id: ws.workspaceId }, select: { id: true, slug: true, settings: true } })
    expect(catalogShare(row, 'https://x', true)).toEqual({ kind: 'pdf' })

    await prisma.$executeRaw`UPDATE public.workspaces SET settings = jsonb_set(settings, '{store}', '{"enabled": true}'::jsonb) WHERE id = ${ws.workspaceId}::uuid`
    row = await prisma.workspaces.findUniqueOrThrow({ where: { id: ws.workspaceId }, select: { id: true, slug: true, settings: true } })
    expect(catalogShare(row, 'https://x', true)).toMatchObject({ kind: 'store' })

    await patchCatalogFile(ws.workspaceId, { source: 'design' })
    expect(await currentCatalogPdf(ws.workspaceId)).toMatchObject({ kind: 'design' })
  })
})
