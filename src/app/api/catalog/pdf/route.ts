import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { normalizePdfConfig } from '@/lib/catalog/pdf/config'
import { renderCatalogPdf } from '@/lib/catalog/pdf/server'
import { catalogFileName } from '@/lib/catalog/pdf/file-state'

export const runtime = 'nodejs'
export const maxDuration = 120

/**
 * POST /api/catalog/pdf { config, preview? } (admins) → application/pdf.
 * The design builder: renders any setup before it is saved. `preview`
 * renders only the first pages (the live preview). Everyone else downloads
 * the saved catalog from /api/catalog/pdf/file.
 */
export async function POST(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const body = (await request.json().catch(() => null)) as { config?: unknown; preview?: unknown } | null
  if (!body) return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  const cfg = normalizePdfConfig(body.config)
  const preview = body.preview === true
  const { db, workspace } = guard.ctx
  try {
    const { pdf, total } = await renderCatalogPdf(db, workspace, cfg, { preview })
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${preview ? 'inline' : 'attachment'}; filename="${catalogFileName(workspace.slug, workspace.locale)}"`,
        'Cache-Control': 'no-store',
        'X-Catalog-Total': String(total),
      },
    })
  } catch (err) {
    console.error('[catalog-pdf] failed:', err instanceof Error ? err.stack : err)
    return NextResponse.json({ error: 'render_failed' }, { status: 500 })
  }
}
