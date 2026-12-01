import 'server-only'
import crypto from 'node:crypto'
import { createElement } from 'react'
import { renderToBuffer } from '@react-pdf/renderer'
import { prisma } from '@/lib/db/prisma'
import { tenantDb, type TenantDb } from '@/lib/db/tenant'
import { downloadObject, removeObjects, uploadObject } from '@/lib/storage'
import type { Workspace } from '@/lib/workspace/types'
import { hasActiveSubscription } from '@/lib/billing/subscriptions'
import { normalizePdfConfig, type CatalogPdfConfig } from './config'
import { catalogPdfData } from './data'
import { CatalogDocument } from './document'
import { catalogFileState, type CatalogFileState, type CatalogGenerated } from './file-state'

// The catalog PDF is built ahead of time and kept in storage, so a download
// is immediate. It is rebuilt when what it shows changes (products, prices,
// categories, payment methods, the design or the business details); a stale
// copy is served while the new one is built.

const BUCKET = 'catalog' as const

/** Free plan: the PDF carries the Whasalia line; the paid plan has no mark. */
export async function catalogBranded(workspaceId: string): Promise<boolean> {
  return !(await hasActiveSubscription(workspaceId))
}

/** Renders a catalog PDF (all pages, or the first ones with `preview`). */
export async function renderCatalogPdf(db: TenantDb, ws: Workspace, cfg: CatalogPdfConfig, opts: { preview?: boolean } = {}) {
  const data = await catalogPdfData(db, ws, cfg, { ...opts, branded: await catalogBranded(ws.id) })
  const element = createElement(CatalogDocument, { data, design: cfg.design, layout: cfg.layout })
  const pdf = await renderToBuffer(element as unknown as Parameters<typeof renderToBuffer>[0])
  return { pdf: Buffer.from(pdf), total: data.total }
}

async function loadWorkspace(workspaceId: string): Promise<Workspace | null> {
  return (await prisma.workspaces.findUnique({ where: { id: workspaceId } })) as unknown as Workspace | null
}

const settingsOf = (ws: Workspace) => (ws.settings ?? {}) as Record<string, unknown>

export function fileStateOf(ws: Workspace): CatalogFileState {
  return catalogFileState(settingsOf(ws).catalog_file, ws.id)
}

/** Changes in what the PDF shows give a new fingerprint. */
export async function catalogFingerprint(ws: Workspace, cfg: CatalogPdfConfig): Promise<string> {
  const rows = await prisma.$queryRaw<{ v: string }[]>`
    SELECT concat_ws('|',
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.products WHERE workspace_id = ${ws.id}::uuid),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.product_variants WHERE workspace_id = ${ws.id}::uuid),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.product_categories WHERE workspace_id = ${ws.id}::uuid),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.payment_methods WHERE workspace_id = ${ws.id}::uuid)
    ) AS v`
  const s = settingsOf(ws)
  // The cover shows the month: a new month is a new catalog.
  const month = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'America/Lima' }).format(new Date())
  const business = [ws.name, ws.logo_url, ws.phone, ws.website, ws.address, ws.city, ws.locale, ws.currency, ws.industry]
  // Subscribing or leaving the paid plan adds or removes the Whasalia line.
  const branded = await catalogBranded(ws.id)
  return crypto
    .createHash('sha256')
    .update(JSON.stringify([3, rows[0]?.v ?? '', month, business, branded, s.product_attributes ?? null, cfg]))
    .digest('hex')
    .slice(0, 24)
}

/** Merges `patch` into settings.catalog_file (other settings untouched). */
export async function patchCatalogFile(workspaceId: string, patch: Record<string, unknown>) {
  await prisma.$executeRaw`UPDATE public.workspaces
    SET settings = jsonb_set(COALESCE(settings, '{}'::jsonb), '{catalog_file}', COALESCE(settings->'catalog_file', '{}'::jsonb) || ${JSON.stringify(patch)}::jsonb)
    WHERE id = ${workspaceId}::uuid`
}

const building = new Map<string, Promise<CatalogGenerated | null>>()

/** Builds the PDF from the saved design and stores it (one build at a time per business). */
export function buildCatalogPdf(workspaceId: string): Promise<CatalogGenerated | null> {
  const running = building.get(workspaceId)
  if (running) return running
  const job = (async () => {
    const ws = await loadWorkspace(workspaceId)
    if (!ws) return null
    const cfg = normalizePdfConfig(settingsOf(ws).catalog_pdf)
    const fp = await catalogFingerprint(ws, cfg)
    const before = fileStateOf(ws).generated
    if (before?.fp === fp) return before
    const { pdf } = await renderCatalogPdf(tenantDb(workspaceId), ws, cfg)
    const path = `${workspaceId}/catalog-pdf/catalogo-${fp}.pdf`
    await uploadObject(BUCKET, path, pdf, 'application/pdf', { upsert: true })
    const generated: CatalogGenerated = { path, fp, at: new Date().toISOString() }
    await patchCatalogFile(workspaceId, { generated })
    if (before && before.path !== path) await removeObjects(BUCKET, [before.path]).catch(() => undefined)
    return generated
  })()
    .catch((err) => {
      console.error('[catalog-pdf] build failed:', err instanceof Error ? err.stack : err)
      return null
    })
    .finally(() => building.delete(workspaceId))
  building.set(workspaceId, job)
  return job
}

export interface CatalogPdfFile {
  path: string
  kind: 'upload' | 'design'
  /** False while a newer copy is being built. */
  fresh: boolean
}

/**
 * The catalog PDF to hand out right now. A stale built copy is returned at
 * once while a fresh one is built in the background; only the very first
 * build is waited for.
 */
export async function currentCatalogPdf(workspaceId: string): Promise<CatalogPdfFile | null> {
  const ws = await loadWorkspace(workspaceId)
  if (!ws) return null
  const state = fileStateOf(ws)
  if (state.source === 'upload' && state.upload) return { path: state.upload.path, kind: 'upload', fresh: true }
  const fp = await catalogFingerprint(ws, normalizePdfConfig(settingsOf(ws).catalog_pdf))
  if (state.generated?.fp === fp) return { path: state.generated.path, kind: 'design', fresh: true }
  if (state.generated) {
    void buildCatalogPdf(workspaceId)
    return { path: state.generated.path, kind: 'design', fresh: false }
  }
  const built = await buildCatalogPdf(workspaceId)
  return built ? { path: built.path, kind: 'design', fresh: true } : null
}

/** The bytes of the current catalog PDF (null when none can be made). */
export async function currentCatalogPdfBytes(workspaceId: string): Promise<{ body: Buffer; file: CatalogPdfFile } | null> {
  const file = await currentCatalogPdf(workspaceId)
  if (!file) return null
  try {
    return { body: (await downloadObject(BUCKET, file.path)).body, file }
  } catch {
    // The stored copy went missing: build it again.
    if (file.kind === 'upload') return null
    await patchCatalogFile(workspaceId, { generated: null })
    const built = await buildCatalogPdf(workspaceId)
    if (!built) return null
    return { body: (await downloadObject(BUCKET, built.path)).body, file: { path: built.path, kind: 'design', fresh: true } }
  }
}

const warmed = new Map<string, number>()
const WARM_EVERY_MS = 5 * 60_000

/** Keeps the built PDF up to date in the background (checked at most every 5 minutes per business). */
export function warmCatalogPdf(workspaceId: string) {
  const last = warmed.get(workspaceId) ?? 0
  if (Date.now() - last < WARM_EVERY_MS) return
  warmed.set(workspaceId, Date.now())
  if (warmed.size > 5000) warmed.delete(warmed.keys().next().value!)
  void currentCatalogPdf(workspaceId).catch(() => undefined)
}
