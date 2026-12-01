// Catalog PDF: what the business chose (design, layout, what shows, texts).
// Pure — used by the builder modal and the server. Saved in
// workspaces.settings.catalog_pdf.

export const PDF_DESIGNS = ['classic', 'showcase', 'boutique'] as const
export type PdfDesign = (typeof PDF_DESIGNS)[number]

/** Products per page; 'list' = compact rows with a small photo. */
export const PDF_LAYOUTS = ['1', '2', '3', '4', '6', '9', 'list'] as const
export type PdfLayout = (typeof PDF_LAYOUTS)[number]

export const SHOW_FIELDS = ['image', 'price', 'compare_at', 'sku', 'stock', 'description', 'category', 'variants', 'attributes', 'tags'] as const
export type ShowField = (typeof SHOW_FIELDS)[number]

export type Mode = 'auto' | 'custom' | 'none'

export interface ItemOptions {
  /** Main photo (one of the product's images). */
  image?: string
  /** More photos, shown when the product has a whole page (layout 1). */
  gallery?: string[]
  /** Extra text for this product (layouts 1 and 2). */
  note?: string
  /** Extra label/value lines for this product (layouts 1 and 2). */
  fields?: { label: string; value: string }[]
}

export interface CatalogPdfConfig {
  design: PdfDesign
  layout: PdfLayout
  show: Record<ShowField, boolean>
  /** Brand color: the design's, or one chosen. */
  color: { mode: 'auto' | 'custom'; value: string }
  logo: { mode: Mode; url: string }
  background: { mode: 'design' | 'color' | 'image'; color: string; image: string }
  cover: { mode: Mode; title: string; subtitle: string }
  header: { mode: Mode; text: string }
  footer: { mode: Mode; text: string; page_numbers: boolean }
  /** Extra text at the start and at the end. */
  intro: string
  outro: string
  payments: { mode: Mode; text: string; qr: boolean }
  products: {
    scope: 'all' | 'categories' | 'selected'
    category_ids: string[]
    /** Chosen products, in the order picked (scope 'selected'). */
    ids: string[]
    only_in_stock: boolean
    group_by_category: boolean
  }
  /** Per product choices, by product id. */
  items: Record<string, ItemOptions>
}

export const DEFAULT_PDF_CONFIG: CatalogPdfConfig = {
  design: 'classic',
  layout: '4',
  show: { image: true, price: true, compare_at: true, sku: false, stock: false, description: true, category: false, variants: true, attributes: false, tags: false },
  color: { mode: 'auto', value: '#10b981' },
  logo: { mode: 'auto', url: '' },
  background: { mode: 'design', color: '#ffffff', image: '' },
  cover: { mode: 'auto', title: '', subtitle: '' },
  header: { mode: 'auto', text: '' },
  footer: { mode: 'auto', text: '', page_numbers: true },
  intro: '',
  outro: '',
  payments: { mode: 'auto', text: '', qr: true },
  products: { scope: 'all', category_ids: [], ids: [], only_in_stock: false, group_by_category: true },
  items: {},
}

/** Each design's own color, used when the color is 'auto' and the business has none. */
export const DESIGN_COLORS: Record<PdfDesign, string> = { classic: '#10b981', showcase: '#0f172a', boutique: '#8b6f47' }

export const MAX_TEXT = 2000
export const MAX_ITEMS = 1000
export const MAX_GALLERY = 4
export const MAX_FIELDS = 8

const HEX = /^#[0-9a-f]{6}$/i
const UUID = /^[0-9a-f-]{36}$/i

const text = (v: unknown, max = MAX_TEXT): string => (typeof v === 'string' ? v.slice(0, max) : '')
const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback)
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const ids = (v: unknown, max = MAX_ITEMS): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && UUID.test(x)))].slice(0, max) : [])
/** Images: our own files (/api/files/...) or https addresses. */
export const isImageUrl = (v: unknown): v is string => typeof v === 'string' && v.length <= 2000 && (/^\/api\/files\//.test(v) || /^https:\/\//i.test(v))
const image = (v: unknown) => (isImageUrl(v) ? v : '')
const MODES = ['auto', 'custom', 'none'] as const

/** Anything stored or sent, made valid (unknown keys dropped, defaults filled). */
export function normalizePdfConfig(raw: unknown): CatalogPdfConfig {
  const r = obj(raw)
  const d = DEFAULT_PDF_CONFIG
  const show = obj(r.show)
  const color = obj(r.color)
  const logo = obj(r.logo)
  const bg = obj(r.background)
  const cover = obj(r.cover)
  const header = obj(r.header)
  const footer = obj(r.footer)
  const payments = obj(r.payments)
  const products = obj(r.products)
  const items: Record<string, ItemOptions> = {}
  for (const [id, v] of Object.entries(obj(r.items)).slice(0, MAX_ITEMS)) {
    if (!UUID.test(id)) continue
    const o = obj(v)
    const item: ItemOptions = {}
    if (isImageUrl(o.image)) item.image = o.image
    const gallery = Array.isArray(o.gallery) ? o.gallery.filter(isImageUrl).slice(0, MAX_GALLERY) : []
    if (gallery.length) item.gallery = gallery
    const note = text(o.note)
    if (note.trim()) item.note = note
    const fields = Array.isArray(o.fields)
      ? o.fields
          .map((f) => ({ label: text(obj(f).label, 60), value: text(obj(f).value, 300) }))
          .filter((f) => f.label.trim() || f.value.trim())
          .slice(0, MAX_FIELDS)
      : []
    if (fields.length) item.fields = fields
    if (Object.keys(item).length) items[id] = item
  }
  return {
    design: pick(r.design, PDF_DESIGNS, d.design),
    layout: pick(typeof r.layout === 'number' ? String(r.layout) : r.layout, PDF_LAYOUTS, d.layout),
    show: Object.fromEntries(SHOW_FIELDS.map((f) => [f, bool(show[f], d.show[f])])) as Record<ShowField, boolean>,
    color: { mode: pick(color.mode, ['auto', 'custom'] as const, d.color.mode), value: typeof color.value === 'string' && HEX.test(color.value) ? color.value : d.color.value },
    logo: { mode: pick(logo.mode, MODES, d.logo.mode), url: image(logo.url) },
    background: {
      mode: pick(bg.mode, ['design', 'color', 'image'] as const, d.background.mode),
      color: typeof bg.color === 'string' && HEX.test(bg.color) ? bg.color : d.background.color,
      image: image(bg.image),
    },
    cover: { mode: pick(cover.mode, MODES, d.cover.mode), title: text(cover.title, 120), subtitle: text(cover.subtitle, 300) },
    header: { mode: pick(header.mode, MODES, d.header.mode), text: text(header.text, 160) },
    footer: { mode: pick(footer.mode, MODES, d.footer.mode), text: text(footer.text, 300), page_numbers: bool(footer.page_numbers, d.footer.page_numbers) },
    intro: text(r.intro),
    outro: text(r.outro),
    payments: { mode: pick(payments.mode, MODES, d.payments.mode), text: text(payments.text), qr: bool(payments.qr, d.payments.qr) },
    products: {
      scope: pick(products.scope, ['all', 'categories', 'selected'] as const, d.products.scope),
      category_ids: ids(products.category_ids, 200),
      ids: ids(products.ids),
      only_in_stock: bool(products.only_in_stock, d.products.only_in_stock),
      group_by_category: bool(products.group_by_category, d.products.group_by_category),
    },
    items,
  }
}

/** Products per page as a number ('list' fits many rows). */
export function perPage(layout: PdfLayout): number {
  return layout === 'list' ? 10 : Number(layout)
}

/** Product notes and custom fields only fit when a product has room (1 or 2 per page). */
export const roomForExtras = (layout: PdfLayout) => layout === '1' || layout === '2'
