import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { removeObjects, uploadObject } from '@/lib/storage'
import { catalogFileName, isPdfBytes, MAX_PDF_BYTES } from '@/lib/catalog/pdf/file-state'
import { currentCatalogPdfBytes, fileStateOf, patchCatalogFile } from '@/lib/catalog/pdf/server'
import { invalidateBusinessContext } from '@/lib/ai/context'

export const runtime = 'nodejs'
export const maxDuration = 120

/**
 * GET /api/catalog/pdf/file → the catalog PDF (uploaded, or built from the
 * saved design), for every member. `?inline=1` opens it instead of downloading.
 */
export async function GET(request: Request) {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { workspace } = guard.ctx
  const got = await currentCatalogPdfBytes(workspace.id)
  if (!got) return NextResponse.json({ error: 'render_failed' }, { status: 500 })
  const inline = new URL(request.url).searchParams.get('inline') === '1'
  return new NextResponse(new Uint8Array(got.body), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${catalogFileName(workspace.slug, workspace.locale)}"`,
      'Content-Length': String(got.body.length),
      'Cache-Control': 'private, no-store',
    },
  })
}

/** POST /api/catalog/pdf/file (admins, multipart: file) → the business's own PDF becomes the catalog. */
export async function POST(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const ws = guard.ctx.workspace
  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  if (file.size === 0 || file.size > MAX_PDF_BYTES) return NextResponse.json({ error: 'file_too_large', max_bytes: MAX_PDF_BYTES }, { status: 413 })
  const bytes = Buffer.from(await file.arrayBuffer())
  if (!isPdfBytes(bytes)) return NextResponse.json({ error: 'pdf_only' }, { status: 415 })
  const before = fileStateOf(ws)
  const path = `${ws.id}/catalog-pdf/upload-${randomUUID()}.pdf`
  try {
    await uploadObject('catalog', path, bytes, 'application/pdf')
  } catch (err) {
    console.error('[catalog-pdf] upload failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'upload_failed' }, { status: 500 })
  }
  const name = (file.name || 'catalogo.pdf').replace(/[\r\n"]/g, '').slice(0, 200)
  // First upload: the agent starts sending it (the admin can turn that off).
  await patchCatalogFile(ws.id, { source: 'upload', upload: { path, name, size: bytes.length, at: new Date().toISOString() }, ...(before.upload ? {} : { agent: true }) })
  if (before.upload) await removeObjects('catalog', [before.upload.path]).catch(() => undefined)
  invalidateBusinessContext(ws.id)
  return NextResponse.json({ ok: true })
}

/** PATCH /api/catalog/pdf/file { source?, agent? } (admins). */
export async function PATCH(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const ws = guard.ctx.workspace
  const body = (await request.json().catch(() => null)) as { source?: unknown; agent?: unknown } | null
  if (!body) return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  const patch: Record<string, unknown> = {}
  if (body.source === 'design' || body.source === 'upload') {
    if (body.source === 'upload' && !fileStateOf(ws).upload) return NextResponse.json({ error: 'no_upload' }, { status: 400 })
    patch.source = body.source
  }
  if (typeof body.agent === 'boolean') patch.agent = body.agent
  if (!Object.keys(patch).length) return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  await patchCatalogFile(ws.id, patch)
  invalidateBusinessContext(ws.id)
  return NextResponse.json({ ok: true })
}

/** DELETE /api/catalog/pdf/file (admins) → removes the uploaded PDF; the built one is used again. */
export async function DELETE() {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const ws = guard.ctx.workspace
  const before = fileStateOf(ws)
  await patchCatalogFile(ws.id, { source: 'design', upload: null })
  if (before.upload) await removeObjects('catalog', [before.upload.path]).catch(() => undefined)
  invalidateBusinessContext(ws.id)
  return NextResponse.json({ ok: true })
}
