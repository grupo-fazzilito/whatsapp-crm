// The catalog PDF everyone gets (store download, panel download, AI agent):
// the business's own uploaded file, or the one built from the saved design.
// Pure — stored in workspaces.settings.catalog_file.

export const MAX_PDF_BYTES = 20 * 1024 * 1024

export interface CatalogUpload {
  /** Object path in the catalog bucket (<workspace id>/catalog-pdf/…). */
  path: string
  /** File name as uploaded (shown in the panel). */
  name: string
  size: number
  at: string
}

export interface CatalogGenerated {
  path: string
  /** Fingerprint of the data it was built from (products, design, business). */
  fp: string
  at: string
}

export interface CatalogFileState {
  /** Which PDF is the catalog: the built one, or the uploaded file. */
  source: 'design' | 'upload'
  /** The AI agent sends the PDF when asked for the catalog (only when there is no published store). */
  agent: boolean
  upload: CatalogUpload | null
  generated: CatalogGenerated | null
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const ownPath = (v: unknown, workspaceId: string): v is string =>
  typeof v === 'string' && v.startsWith(`${workspaceId}/catalog-pdf/`) && !v.includes('..') && v.length <= 500

/** Stored value (anything) → state; paths outside the workspace's folder are dropped. */
export function catalogFileState(raw: unknown, workspaceId: string): CatalogFileState {
  const r = obj(raw)
  const u = obj(r.upload)
  const g = obj(r.generated)
  const upload: CatalogUpload | null = ownPath(u.path, workspaceId)
    ? { path: u.path, name: typeof u.name === 'string' && u.name ? u.name.slice(0, 200) : 'catalogo.pdf', size: Number(u.size) || 0, at: typeof u.at === 'string' ? u.at : '' }
    : null
  const generated: CatalogGenerated | null =
    ownPath(g.path, workspaceId) && typeof g.fp === 'string' ? { path: g.path, fp: g.fp, at: typeof g.at === 'string' ? g.at : '' } : null
  return {
    source: r.source === 'upload' && upload ? 'upload' : 'design',
    agent: r.agent === true,
    upload,
    generated,
  }
}

/** True when the bytes are a PDF file. */
export function isPdfBytes(b: Uint8Array): boolean {
  return b.length > 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d // %PDF-
}

/** Download name: catalogo-<slug>.pdf (catalog-<slug>.pdf in English). */
export function catalogFileName(slug: string | null | undefined, locale: string | null | undefined): string {
  const base = locale === 'en' ? 'catalog' : 'catalogo'
  const s = (slug ?? '').replace(/[^a-z0-9-]/gi, '').slice(0, 60)
  return s ? `${base}-${s}.pdf` : `${base}.pdf`
}

/** Public address of the catalog PDF of a store. */
export function storeCatalogPdfPath(slug: string): string {
  return `/tienda/${encodeURIComponent(slug)}/catalogo.pdf`
}
