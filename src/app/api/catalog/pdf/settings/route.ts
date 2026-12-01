import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { prisma } from '@/lib/db/prisma'
import { normalizePdfConfig } from '@/lib/catalog/pdf/config'
import { buildCatalogPdf, catalogBranded, fileStateOf } from '@/lib/catalog/pdf/server'
import { publicUrl } from '@/lib/storage'
import { storePath, storeSettings } from '@/lib/store/settings'
import { siteUrl } from '@/lib/real-estate/listing/url'

/**
 * GET /api/catalog/pdf/settings (admins) → the saved catalog PDF design (or
 * the defaults), the uploaded file, the store, and the products to pick from.
 */
export async function GET() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx
  const settings = (workspace.settings ?? {}) as Record<string, unknown>
  const [categories, products, payments, branded] = await Promise.all([
    db.product_categories.findMany({ select: { id: true, name: true }, orderBy: [{ sort_order: 'asc' }, { name: 'asc' }] }),
    db.products.findMany({
      where: { is_active: true },
      select: { id: true, name: true, category_id: true, images: true, price: true, currency: true },
      orderBy: [{ is_featured: 'desc' }, { sort_order: 'asc' }, { name: 'asc' }],
      take: 2000,
    }),
    db.payment_methods.count({ where: { is_active: true } }),
    catalogBranded(workspace.id),
  ])
  const file = fileStateOf(workspace)
  const store = storeSettings(settings.store)
  return NextResponse.json({
    config: normalizePdfConfig(settings.catalog_pdf),
    saved: !!settings.catalog_pdf,
    has_logo: !!workspace.logo_url,
    payment_methods: payments,
    categories,
    products: products.map((p) => ({ ...p, price: p.price === null ? null : Number(p.price), images: Array.isArray(p.images) ? p.images.filter((u) => typeof u === 'string') : [] })),
    file: {
      source: file.source,
      agent: file.agent,
      upload: file.upload ? { name: file.upload.name, size: file.upload.size, at: file.upload.at, url: publicUrl('catalog', file.upload.path) } : null,
    },
    store: { enabled: store.enabled, url: siteUrl() + storePath(workspace.slug) },
    branded,
  })
}

/** PUT /api/catalog/pdf/settings { config } (admins) → { config }: the design everyone downloads. */
export async function PUT(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const body = (await request.json().catch(() => null)) as { config?: unknown } | null
  if (!body?.config) return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  const config = normalizePdfConfig(body.config)
  const json = JSON.stringify(config)
  if (json.length > 400_000) return NextResponse.json({ error: 'too_large' }, { status: 413 })
  await prisma.$executeRaw`UPDATE public.workspaces
    SET settings = jsonb_set(COALESCE(settings, '{}'::jsonb), '{catalog_pdf}', ${json}::jsonb)
    WHERE id = ${guard.ctx.workspace.id}::uuid`
  // Build the new PDF now so the next download is immediate.
  void buildCatalogPdf(guard.ctx.workspace.id)
  return NextResponse.json({ config })
}
