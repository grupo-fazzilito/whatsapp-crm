import { NextResponse } from 'next/server'
import { renderToBuffer } from '@react-pdf/renderer'
import { createElement } from 'react'
import { requireWorkspace } from '@/lib/workspace/context'
import { normalizePdfConfig } from '@/lib/catalog/pdf/config'
import { catalogPdfData } from '@/lib/catalog/pdf/data'
import { CatalogDocument } from '@/lib/catalog/pdf/document'

export const runtime = 'nodejs'
export const maxDuration = 120

/**
 * POST /api/catalog/pdf { config, preview? } → application/pdf.
 * `preview` renders only the first pages (the builder's live preview).
 */
export async function POST(request: Request) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const body = (await request.json().catch(() => null)) as { config?: unknown; preview?: unknown } | null
  if (!body) return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  const cfg = normalizePdfConfig(body.config)
  const preview = body.preview === true
  const { db, workspace } = guard.ctx
  try {
    const data = await catalogPdfData(db, workspace, cfg, { preview })
    const element = createElement(CatalogDocument, { data, design: cfg.design, layout: cfg.layout })
    const pdf = await renderToBuffer(element as unknown as Parameters<typeof renderToBuffer>[0])
    const name = `catalogo-${workspace.slug || 'whasalia'}.pdf`
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${preview ? 'inline' : 'attachment'}; filename="${name}"`,
        'Cache-Control': 'no-store',
        'X-Catalog-Total': String(data.total),
      },
    })
  } catch (err) {
    console.error('[catalog-pdf] failed:', err instanceof Error ? err.stack : err)
    return NextResponse.json({ error: 'render_failed' }, { status: 500 })
  }
}
