import { NextResponse } from 'next/server'
import { loadStore } from '@/lib/store/server'
import { visitorIp } from '@/lib/store/request'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'
import { catalogFileName } from '@/lib/catalog/pdf/file-state'
import { currentCatalogPdfBytes } from '@/lib/catalog/pdf/server'

export const runtime = 'nodejs'
export const maxDuration = 120

/**
 * GET /tienda/<slug>/catalogo.pdf → the store's whole catalog as a PDF
 * (the business's own file, or the one built from its design). Opens in
 * the browser; `?descargar=1` downloads it.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const limit = checkRateLimit(`store-pdf:${visitorIp(request)}`, { limit: 30, windowMs: 60_000 })
  if (!limit.success) return rateLimitResponse(limit)
  const s = await loadStore(slug)
  if (!s) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const got = await currentCatalogPdfBytes(s.workspace.id)
  if (!got) return NextResponse.json({ error: 'unavailable' }, { status: 503 })
  const download = new URL(request.url).searchParams.has('descargar')
  return new NextResponse(new Uint8Array(got.body), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${catalogFileName(s.workspace.slug, s.workspace.locale)}"`,
      'Content-Length': String(got.body.length),
      'X-Content-Type-Options': 'nosniff',
      // Unpublished stores are only seen by members (preview): never cache those.
      'Cache-Control': s.preview ? 'private, no-store' : 'public, max-age=300',
      ...(s.preview ? { 'X-Robots-Tag': 'noindex' } : {}),
    },
  })
}
