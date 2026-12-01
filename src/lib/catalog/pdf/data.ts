import 'server-only'
import type { TenantDb } from '@/lib/db/tenant'
import type { Workspace } from '@/lib/workspace/types'
import { productAttributesFor } from '@/lib/catalog/attributes'
import { formatMoney } from '@/lib/workspace/countries'
import { DESIGN_COLORS, MAX_GALLERY, perPage, roomForExtras, type CatalogPdfConfig } from './config'
import { pdfImage } from './images'

// Everything the PDF shows, already resolved: texts per the "auto/custom/none"
// choices, prices formatted, photos as data URLs.

export interface PdfProduct {
  id: string
  name: string
  category: string | null
  price: string | null
  compare_at: string | null
  sku: string | null
  stock: string | null
  description: string | null
  variants: string | null
  attributes: { label: string; value: string }[]
  tags: string[]
  image: string | null
  gallery: string[]
  note: string | null
  fields: { label: string; value: string }[]
}

export interface PdfPayment {
  name: string
  instructions: string | null
  qr: string | null
}

export interface PdfData {
  locale: 'es' | 'en'
  color: string
  business: string
  logo: string | null
  background: string | null
  cover: { title: string; subtitle: string; date: string } | null
  header: string | null
  footer: string | null
  pageNumbers: boolean
  intro: string | null
  outro: string | null
  payments: { list: PdfPayment[]; text: string | null } | null
  /** Products in order, split by category when grouping. */
  sections: { title: string | null; products: PdfProduct[] }[]
  total: number
}

const plain = (s: string | null | undefined) =>
  (s ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim()

/** Photo width in pixels per layout (sharp enough to print, small enough to send). */
const PHOTO_WIDTH: Record<string, number> = { '1': 1200, '2': 900, '3': 700, '4': 700, '6': 520, '9': 420, list: 240 }

/** With `preview`, only what fits on the first pages (fast, for the live preview). */
export async function catalogPdfData(db: TenantDb, ws: Workspace, cfg: CatalogPdfConfig, opts: { preview?: boolean } = {}): Promise<PdfData> {
  const locale = ws.locale === 'en' ? 'en' : 'es'
  const p = cfg.products
  const [categories, rawProducts, methods] = await Promise.all([
    db.product_categories.findMany({ select: { id: true, name: true, sort_order: true }, orderBy: [{ sort_order: 'asc' }, { name: 'asc' }] }),
    db.products.findMany({
      where: {
        is_active: true,
        ...(p.scope === 'categories' ? { category_id: { in: p.category_ids } } : {}),
        ...(p.scope === 'selected' ? { id: { in: p.ids } } : {}),
      },
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        compare_at_price: true,
        currency: true,
        sku: true,
        stock: true,
        track_stock: true,
        images: true,
        tags: true,
        attributes: true,
        category_id: true,
        is_featured: true,
        sort_order: true,
        product_variants: { where: { is_active: true }, select: { name: true, price: true, stock: true }, orderBy: { sort_order: 'asc' } },
      },
      orderBy: [{ is_featured: 'desc' }, { sort_order: 'asc' }, { name: 'asc' }],
      take: 2000,
    }),
    cfg.payments.mode === 'auto'
      ? db.payment_methods.findMany({ where: { is_active: true }, select: { name: true, instructions: true, qr_image_url: true }, orderBy: { sort_order: 'asc' } })
      : Promise.resolve([]),
  ])

  const catName = new Map(categories.map((c) => [c.id, c.name]))
  const catOrder = new Map(categories.map((c, i) => [c.id, i]))
  const attrFields = productAttributesFor(ws.industry, ws.settings)
  const money = (n: unknown, currency: string | null) => (n === null || n === undefined ? null : formatMoney(Number(n), currency || ws.currency, locale === 'en' ? 'en-US' : 'es-PE'))
  const inStock = (r: (typeof rawProducts)[number]) =>
    !r.track_stock || (r.product_variants.length ? r.product_variants.some((v) => v.stock === null || v.stock > 0) : (r.stock ?? 0) > 0)

  let rows = rawProducts.filter((r) => !p.only_in_stock || inStock(r))
  if (p.scope === 'selected') {
    const order = new Map(p.ids.map((id, i) => [id, i]))
    rows = rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
  } else if (p.group_by_category) {
    rows = rows.sort((a, b) => (catOrder.get(a.category_id ?? '') ?? 1e9) - (catOrder.get(b.category_id ?? '') ?? 1e9))
  }
  const total = rows.length
  if (opts.preview) rows = rows.slice(0, perPage(cfg.layout) * 2)

  const width = PHOTO_WIDTH[cfg.layout]
  const extras = roomForExtras(cfg.layout)
  const products: (PdfProduct & { category_id: string | null })[] = await Promise.all(
    rows.map(async (r) => {
      const item = cfg.items[r.id] ?? {}
      const images = (Array.isArray(r.images) ? r.images : []).filter((u): u is string => typeof u === 'string')
      const main = item.image && images.includes(item.image) ? item.image : images[0]
      const gallery = cfg.layout === '1' ? (item.gallery ?? []).filter((u) => images.includes(u) && u !== main).slice(0, MAX_GALLERY) : []
      const [image, ...galleryImgs] = await Promise.all([
        cfg.show.image && main ? pdfImage(main, width) : Promise.resolve(null),
        ...gallery.map((u) => pdfImage(u, 500)),
      ])
      const prices = r.product_variants.map((v) => v.price).filter((v) => v !== null).map(Number)
      const base = r.price === null ? null : Number(r.price)
      const lo = prices.length ? Math.min(...prices) : base
      const hi = prices.length ? Math.max(...prices) : base
      const price = lo === null ? null : lo !== hi ? `${money(lo, r.currency)} – ${money(hi, r.currency)}` : money(lo, r.currency)
      const attrs = (r.attributes ?? {}) as Record<string, unknown>
      const stockN = r.product_variants.length ? r.product_variants.reduce((s, v) => s + (v.stock ?? 0), 0) : r.stock
      return {
        id: r.id,
        category_id: r.category_id,
        name: r.name,
        category: r.category_id ? (catName.get(r.category_id) ?? null) : null,
        price: cfg.show.price ? price : null,
        compare_at: cfg.show.price && cfg.show.compare_at && r.compare_at_price !== null && base !== null && Number(r.compare_at_price) > base ? money(r.compare_at_price, r.currency) : null,
        sku: cfg.show.sku && r.sku ? r.sku : null,
        stock: cfg.show.stock && r.track_stock && stockN !== null ? String(stockN) : null,
        description: cfg.show.description ? plain(r.description) || null : null,
        variants: cfg.show.variants && r.product_variants.length ? r.product_variants.map((v) => v.name).join(' · ') : null,
        attributes: cfg.show.attributes
          ? attrFields
              .filter((f) => attrs[f.key] !== undefined && attrs[f.key] !== null && attrs[f.key] !== '')
              .map((f) => {
                const v = attrs[f.key]
                const label = (o: string) => f.options?.find((x) => x.value === o)?.label[locale] ?? o
                const value = Array.isArray(v) ? v.map((x) => label(String(x))).join(', ') : typeof v === 'boolean' ? (v ? (locale === 'en' ? 'Yes' : 'Sí') : 'No') : label(String(v))
                return { label: f.label[locale], value: `${value}${f.unit ? ` ${f.unit}` : ''}` }
              })
          : [],
        tags: cfg.show.tags && Array.isArray(r.tags) ? (r.tags as string[]) : [],
        image,
        gallery: galleryImgs.filter((x): x is string => !!x),
        note: extras ? item.note?.trim() || null : null,
        fields: extras ? (item.fields ?? []) : [],
      }
    }),
  )

  const sections: PdfData['sections'] = []
  if (p.group_by_category && p.scope !== 'selected') {
    for (const prod of products) {
      const title = prod.category ?? (locale === 'en' ? 'Other products' : 'Otros productos')
      const last = sections[sections.length - 1]
      if (last && last.title === title) last.products.push(prod)
      else sections.push({ title, products: [prod] })
    }
  } else if (products.length) sections.push({ title: null, products })

  const contact = [ws.phone, ws.website?.replace(/^https?:\/\//, ''), [ws.address, ws.city].filter(Boolean).join(', ')].filter((s) => s && s.trim()).join('  ·  ')
  const logoUrl = cfg.logo.mode === 'none' ? null : cfg.logo.mode === 'custom' ? cfg.logo.url || null : ws.logo_url
  const [logo, background, ...qrs] = await Promise.all([
    logoUrl ? pdfImage(logoUrl, 500) : Promise.resolve(null),
    cfg.background.mode === 'image' && cfg.background.image ? pdfImage(cfg.background.image, 1600) : Promise.resolve(null),
    ...methods.map((m) => (cfg.payments.qr && m.qr_image_url ? pdfImage(m.qr_image_url, 400) : Promise.resolve(null))),
  ])
  const date = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-PE', { month: 'long', year: 'numeric', timeZone: 'America/Lima' }).format(new Date())

  return {
    locale,
    color: cfg.color.mode === 'custom' ? cfg.color.value : DESIGN_COLORS[cfg.design],
    business: ws.name,
    logo,
    background,
    cover:
      cfg.cover.mode === 'none'
        ? null
        : {
            title: (cfg.cover.mode === 'custom' && cfg.cover.title.trim()) || (locale === 'en' ? 'Catalog' : 'Catálogo'),
            subtitle: cfg.cover.mode === 'custom' ? cfg.cover.subtitle : '',
            date,
          },
    header: cfg.header.mode === 'none' ? null : cfg.header.mode === 'custom' ? cfg.header.text || null : ws.name,
    footer: cfg.footer.mode === 'none' ? null : cfg.footer.mode === 'custom' ? cfg.footer.text || null : contact || null,
    pageNumbers: cfg.footer.page_numbers,
    intro: cfg.intro.trim() || null,
    outro: cfg.outro.trim() || null,
    payments:
      cfg.payments.mode === 'none'
        ? null
        : cfg.payments.mode === 'custom'
          ? cfg.payments.text.trim()
            ? { list: [], text: cfg.payments.text.trim() }
            : null
          : methods.length
            ? { list: methods.map((m, i) => ({ name: m.name, instructions: plain(m.instructions) || null, qr: qrs[i] ?? null })), text: null }
            : null,
    sections,
    total,
  }
}
