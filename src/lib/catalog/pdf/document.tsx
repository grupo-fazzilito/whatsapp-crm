/* eslint-disable jsx-a11y/alt-text -- react-pdf's <Image> has no alt */
import { Document, Font, Image, Link, Page, Text, View } from '@react-pdf/renderer'
import type { Style } from '@react-pdf/stylesheet'
import type { PdfDesign, PdfLayout } from './config'
import { perPage } from './config'
import type { PdfData, PdfProduct } from './data'

// The catalog PDF (A4). Three looks over the same structure: cover, product
// pages (N per page, each category from a new page), then a closing page
// with the extra text and the payment methods.

interface Theme {
  font: string
  bold: string
  italic: string
  page: string
  ink: string
  muted: string
  line: string
  card: Style
  photoBg: string
  upper: boolean
}

const THEMES: Record<PdfDesign, Theme> = {
  classic: {
    font: 'Helvetica',
    bold: 'Helvetica-Bold',
    italic: 'Helvetica-Oblique',
    page: '#ffffff',
    ink: '#0f172a',
    muted: '#64748b',
    line: '#e2e8f0',
    card: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, backgroundColor: '#ffffff' },
    photoBg: '#f8fafc',
    upper: false,
  },
  showcase: {
    font: 'Helvetica',
    bold: 'Helvetica-Bold',
    italic: 'Helvetica-Oblique',
    page: '#f1f5f9',
    ink: '#0f172a',
    muted: '#475569',
    line: '#cbd5e1',
    card: { borderRadius: 10, backgroundColor: '#ffffff' },
    photoBg: '#e2e8f0',
    upper: true,
  },
  boutique: {
    font: 'Times-Roman',
    bold: 'Times-Bold',
    italic: 'Times-Italic',
    page: '#faf7f2',
    ink: '#2b2118',
    muted: '#7c6a58',
    line: '#e6dccd',
    card: { backgroundColor: 'transparent' },
    photoBg: '#f1ebe1',
    upper: false,
  },
}

// Words are never split with a hyphen (titles and names read better whole).
Font.registerHyphenationCallback((word) => [word])

const PAGE_H = 841.89
const PAGE_PAD = 34
/** Height a section title takes, per design. */
const TITLE_H: Record<PdfDesign, number> = { classic: 28, showcase: 40, boutique: 46 }
/** Grid per layout: columns × rows, and how each product is drawn. */
const GRID: Record<PdfLayout, { cols: number; rows: number; kind: 'full' | 'wide' | 'card' | 'row' }> = {
  '1': { cols: 1, rows: 1, kind: 'full' },
  '2': { cols: 1, rows: 2, kind: 'wide' },
  '3': { cols: 1, rows: 3, kind: 'wide' },
  '4': { cols: 2, rows: 2, kind: 'card' },
  '6': { cols: 2, rows: 3, kind: 'card' },
  '9': { cols: 3, rows: 3, kind: 'card' },
  list: { cols: 1, rows: 10, kind: 'row' },
}

interface Props {
  data: PdfData
  design: PdfDesign
  layout: PdfLayout
}

export function CatalogDocument({ data, design, layout }: Props) {
  const th = THEMES[design]
  const n = perPage(layout)
  const pages: { title: string | null; products: PdfProduct[] }[] = []
  for (const s of data.sections) for (let i = 0; i < s.products.length; i += n) pages.push({ title: i === 0 ? s.title : null, products: s.products.slice(i, i + n) })
  const closing = !!(data.outro || data.payments)
  const padTop = PAGE_PAD + (data.header || data.logo ? 26 : 0)
  const padBottom = PAGE_PAD + 18
  const pageStyle: Style = { backgroundColor: data.background ? '#ffffff' : th.page, fontFamily: th.font, color: th.ink, fontSize: 9, paddingTop: padTop, paddingBottom: padBottom, paddingHorizontal: PAGE_PAD }
  // The grid gets an exact height so the products fill the page (flex alone doesn't stretch inside a page).
  const gridHeight = (title: boolean) => PAGE_H - padTop - padBottom - (title ? TITLE_H[design] : 0) - 2
  const t = (es: string, en: string) => (data.locale === 'en' ? en : es)

  return (
    <Document title={`${data.business} — ${data.cover?.title ?? t('Catálogo', 'Catalog')}`} author={data.business} creator="Whasalia" producer="Whasalia">
      {data.cover && <Cover data={data} th={th} design={design} />}
      {!data.cover && data.intro && (
        <Page size="A4" style={pageStyle}>
          <Chrome data={data} th={th} design={design} />
          <Text style={{ fontSize: 11, lineHeight: 1.6 }}>{data.intro}</Text>
        </Page>
      )}
      {pages.map((pg, i) => (
        <Page key={i} size="A4" style={pageStyle} wrap={false}>
          <Chrome data={data} th={th} design={design} />
          {pg.title && <SectionTitle title={pg.title} th={th} design={design} color={data.color} />}
          <Grid products={pg.products} layout={layout} height={gridHeight(!!pg.title)} th={th} design={design} color={data.color} locale={data.locale} />
        </Page>
      ))}
      {pages.length === 0 && (
        <Page size="A4" style={pageStyle}>
          <Chrome data={data} th={th} design={design} />
          <Text style={{ color: th.muted, fontSize: 11 }}>{t('No hay productos con estos filtros.', 'No products match these filters.')}</Text>
        </Page>
      )}
      {closing && (
        <Page size="A4" style={pageStyle} wrap>
          <Chrome data={data} th={th} design={design} />
          {data.outro && <Text style={{ fontSize: 11, lineHeight: 1.6, marginBottom: 22 }}>{data.outro}</Text>}
          {data.payments && <Payments payments={data.payments} th={th} design={design} color={data.color} locale={data.locale} />}
        </Page>
      )}
    </Document>
  )
}

/** Background image, header and footer of every inner page. */
function Chrome({ data, th, design }: { data: PdfData; th: Theme; design: PdfDesign }) {
  const band = design === 'showcase'
  return (
    <>
      {data.background && <Image fixed src={data.background} style={{ position: 'absolute', top: 0, left: 0, width: 595.28, height: 841.89, objectFit: 'cover' }} />}
      {(data.header || data.logo) && (
        <View
          fixed
          style={{
            position: 'absolute',
            top: band ? 0 : 22,
            left: band ? 0 : PAGE_PAD,
            right: band ? 0 : PAGE_PAD,
            height: band ? 44 : 30,
            paddingHorizontal: band ? PAGE_PAD : 0,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: design === 'boutique' ? 'center' : 'space-between',
            backgroundColor: band ? data.color : undefined,
            borderBottomWidth: band ? 0 : design === 'boutique' ? 0.5 : 1.5,
            borderBottomColor: design === 'boutique' ? th.line : data.color,
          }}
        >
          {data.logo && design !== 'boutique' && <Image src={data.logo} style={{ height: band ? 26 : 22, maxWidth: 110, objectFit: 'contain' }} />}
          {data.header && (
            <Text style={{ fontFamily: design === 'boutique' ? th.italic : th.bold, fontSize: design === 'boutique' ? 12 : 10, color: band ? '#ffffff' : th.ink, letterSpacing: design === 'boutique' ? 1 : 0.3 }}>
              {design === 'boutique' ? data.header : data.header.toUpperCase()}
            </Text>
          )}
        </View>
      )}
      {data.branding && <Branding branding={data.branding} color={th.muted} />}
      {(data.footer || data.pageNumbers) && (
        <View fixed style={{ position: 'absolute', bottom: 18, left: PAGE_PAD, right: PAGE_PAD, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 0.5, borderTopColor: th.line, paddingTop: 6 }}>
          <Text style={{ fontSize: 7.5, color: th.muted, maxWidth: 440 }}>{data.footer ?? ''}</Text>
          {data.pageNumbers && <Text style={{ fontSize: 7.5, color: th.muted }} render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />}
        </View>
      )}
    </>
  )
}

/** Free plan: one small line under the footer, linking to Whasalia. */
function Branding({ branding, color }: { branding: NonNullable<PdfData['branding']>; color: string }) {
  return (
    <View fixed style={{ position: 'absolute', bottom: 6, left: PAGE_PAD, right: PAGE_PAD, alignItems: 'center' }}>
      <Link src={branding.url} style={{ fontSize: 6.5, color, textDecoration: 'none' }}>
        {branding.text}
      </Link>
    </View>
  )
}

function Cover({ data, th, design }: { data: PdfData; th: Theme; design: PdfDesign }) {
  const c = data.cover!
  const dark = design === 'showcase'
  const fg = dark ? '#ffffff' : th.ink
  return (
    <Page size="A4" style={{ fontFamily: th.font, backgroundColor: dark ? data.color : th.page, color: fg, padding: 56 }}>
      {data.background && !dark && <Image src={data.background} style={{ position: 'absolute', top: 0, left: 0, width: 595.28, height: 841.89, objectFit: 'cover' }} />}
      {design === 'classic' && <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 14, backgroundColor: data.color }} />}
      {design === 'boutique' && <View style={{ position: 'absolute', top: 28, left: 28, right: 28, bottom: 28, borderWidth: 0.75, borderColor: th.line }} />}
      <View style={{ flex: 1, justifyContent: 'center', alignItems: design === 'classic' ? 'flex-start' : 'center' }}>
        {data.logo && <Image src={data.logo} style={{ maxHeight: 110, maxWidth: 240, objectFit: 'contain', marginBottom: 36 }} />}
        <Text style={{ fontFamily: design === 'boutique' ? th.italic : th.bold, fontSize: design === 'boutique' ? 46 : 40, letterSpacing: design === 'showcase' ? 2 : 0, textAlign: design === 'classic' ? 'left' : 'center' }}>
          {design === 'showcase' ? c.title.toUpperCase() : c.title}
        </Text>
        {design !== 'showcase' && <View style={{ width: 64, height: design === 'boutique' ? 0.75 : 3, backgroundColor: design === 'boutique' ? th.muted : data.color, marginVertical: 18 }} />}
        <Text style={{ fontFamily: th.bold, fontSize: 16, marginTop: design === 'showcase' ? 16 : 0, textAlign: design === 'classic' ? 'left' : 'center' }}>{data.business}</Text>
        {c.subtitle ? <Text style={{ fontSize: 12, marginTop: 10, color: dark ? '#e2e8f0' : th.muted, textAlign: design === 'classic' ? 'left' : 'center', maxWidth: 420, lineHeight: 1.5 }}>{c.subtitle}</Text> : null}
        {data.intro && <Text style={{ fontSize: 10.5, marginTop: 26, color: dark ? '#f1f5f9' : th.ink, textAlign: design === 'classic' ? 'left' : 'center', maxWidth: 440, lineHeight: 1.6, maxLines: 16, textOverflow: 'ellipsis' }}>{data.intro}</Text>}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: design === 'classic' ? 'space-between' : 'center', gap: 12 }}>
        <Text style={{ fontSize: 9, color: dark ? '#e2e8f0' : th.muted }}>{c.date.charAt(0).toUpperCase() + c.date.slice(1)}</Text>
        {data.footer && design === 'classic' && <Text style={{ fontSize: 9, color: th.muted }}>{data.footer}</Text>}
      </View>
      {data.branding && <Branding branding={data.branding} color={dark ? '#e2e8f0' : th.muted} />}
    </Page>
  )
}

function SectionTitle({ title, th, design, color }: { title: string; th: Theme; design: PdfDesign; color: string }) {
  if (design === 'showcase')
    return (
      <View style={{ height: TITLE_H.showcase - 12, justifyContent: 'center', backgroundColor: '#0f172a', borderRadius: 6, paddingHorizontal: 12, marginBottom: 12, borderLeftWidth: 5, borderLeftColor: color }}>
        <Text style={{ fontFamily: th.bold, fontSize: 13, color: '#ffffff', letterSpacing: 1 }}>{title.toUpperCase()}</Text>
      </View>
    )
  if (design === 'boutique')
    return (
      <View style={{ height: TITLE_H.boutique - 14, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
        <Text style={{ fontFamily: th.italic, fontSize: 20 }}>{title}</Text>
        <View style={{ width: 40, height: 0.75, backgroundColor: th.muted, marginTop: 6 }} />
      </View>
    )
  return (
    <View style={{ height: TITLE_H.classic - 12, flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 }}>
      <View style={{ width: 4, height: 16, backgroundColor: color, borderRadius: 2 }} />
      <Text style={{ fontFamily: th.bold, fontSize: 14 }}>{title}</Text>
    </View>
  )
}

interface CardProps {
  p: PdfProduct
  th: Theme
  design: PdfDesign
  color: string
  locale: 'es' | 'en'
}

function Grid({ products, layout, height, th, design, color, locale }: { products: PdfProduct[]; layout: PdfLayout; height: number } & Omit<CardProps, 'p'>) {
  const g = GRID[layout]
  const rows: PdfProduct[][] = []
  for (let i = 0; i < g.rows; i++) rows.push(products.slice(i * g.cols, i * g.cols + g.cols))
  const gap = g.kind === 'row' ? 0 : design === 'boutique' ? 18 : 12
  return (
    <View style={{ height, gap }}>
      {rows.map((row, i) => (
        <View key={i} style={{ flexGrow: 1, flexBasis: 0, flexDirection: 'row', gap }}>
          {Array.from({ length: g.cols }, (_, j) => {
            const p = row[j]
            const props = { th, design, color, locale }
            if (!p) return <View key={j} style={{ flexGrow: 1, flexBasis: 0 }} />
            return (
              <View key={p.id} style={{ flexGrow: 1, flexBasis: 0 }}>
                {g.kind === 'full' ? <FullCard p={p} {...props} /> : g.kind === 'wide' ? <WideCard p={p} {...props} /> : g.kind === 'row' ? <RowCard p={p} {...props} /> : <Card p={p} {...props} dense={layout === '9'} />}
              </View>
            )
          })}
        </View>
      ))}
    </View>
  )
}

function Photo({ src, th, style }: { src: string | null; th: Theme; style: Style }) {
  // The image is laid over its box (absolute), so it never makes the box grow past the page.
  return (
    <View style={{ backgroundColor: th.photoBg, overflow: 'hidden', position: 'relative', ...style }}>
      {src && <Image src={src} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, objectFit: 'contain' }} />}
    </View>
  )
}

function Price({ p, th, design, color, size }: Omit<CardProps, 'locale'> & { size: number }) {
  if (!p.price) return null
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
      {design === 'showcase' ? (
        <Text style={{ fontFamily: th.bold, fontSize: size, color: '#ffffff', backgroundColor: color, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>{p.price}</Text>
      ) : (
        <Text style={{ fontFamily: design === 'boutique' ? th.italic : th.bold, fontSize: size, color: design === 'boutique' ? th.ink : color }}>{p.price}</Text>
      )}
      {p.compare_at && <Text style={{ fontSize: size * 0.72, color: th.muted, textDecoration: 'line-through' }}>{p.compare_at}</Text>}
    </View>
  )
}

/** SKU · stock · category, in small type. */
function Meta({ p, th, locale }: Pick<CardProps, 'p' | 'th' | 'locale'>) {
  const parts = [p.category, p.sku && `${locale === 'en' ? 'Code' : 'Cód.'} ${p.sku}`, p.stock && `${locale === 'en' ? 'Stock' : 'Stock'}: ${p.stock}`].filter(Boolean)
  if (!parts.length) return null
  return <Text style={{ fontSize: 7, color: th.muted }}>{parts.join('  ·  ')}</Text>
}

function Name({ p, th, design, size, lines }: Pick<CardProps, 'p' | 'th' | 'design'> & { size: number; lines?: number }) {
  return (
    <Text style={{ fontFamily: th.bold, fontSize: size, letterSpacing: th.upper ? 0.4 : 0, textAlign: design === 'boutique' ? 'center' : 'left', maxLines: lines, textOverflow: lines ? 'ellipsis' : undefined }}>
      {th.upper ? p.name.toUpperCase() : p.name}
    </Text>
  )
}

/** Grid card (4, 6 or 9 per page): photo on top, details below. */
function Card({ p, th, design, color, locale, dense }: CardProps & { dense: boolean }) {
  const center = design === 'boutique'
  return (
    <View style={{ flex: 1, ...th.card, overflow: 'hidden' }}>
      {p.image !== null && <Photo src={p.image} th={th} style={{ flexGrow: 1, flexBasis: 0, minHeight: 50 }} />}
      <View style={{ padding: dense ? 6 : 9, gap: 3, alignItems: center ? 'center' : 'flex-start' }}>
        <Name p={p} th={th} design={design} size={dense ? 8.5 : 10.5} lines={2} />
        <Meta p={p} th={th} locale={locale} />
        {p.description && !dense && <Text style={{ fontSize: 7.5, color: th.muted, lineHeight: 1.35, maxLines: 3, textOverflow: 'ellipsis', textAlign: center ? 'center' : 'left' }}>{p.description}</Text>}
        {p.variants && <Text style={{ fontSize: 7, color: th.muted, maxLines: 1, textOverflow: 'ellipsis' }}>{p.variants}</Text>}
        <Price p={p} th={th} design={design} color={color} size={dense ? 9.5 : 12} />
      </View>
    </View>
  )
}

/** Wide card (2 or 3 per page): photo on the left, details on the right. */
function WideCard({ p, th, design, color, locale }: CardProps) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', ...th.card, overflow: 'hidden' }}>
      {p.image !== null && <Photo src={p.image} th={th} style={{ width: '42%' }} />}
      <View style={{ flex: 1, padding: 14, gap: 5, justifyContent: 'center' }}>
        <Name p={p} th={th} design="classic" size={14} lines={2} />
        <Meta p={p} th={th} locale={locale} />
        {p.description && <Text style={{ fontSize: 8.5, color: th.muted, lineHeight: 1.45, maxLines: p.note || p.fields.length ? 4 : 8, textOverflow: 'ellipsis' }}>{p.description}</Text>}
        <Attributes p={p} th={th} />
        {p.variants && <Text style={{ fontSize: 8, color: th.muted }}>{p.variants}</Text>}
        {p.note && <Text style={{ fontSize: 8.5, fontFamily: th.italic, maxLines: 4, textOverflow: 'ellipsis' }}>{p.note}</Text>}
        <Price p={p} th={th} design={design} color={color} size={15} />
      </View>
    </View>
  )
}

/** One product per page: big photo, gallery, every detail. */
function FullCard({ p, th, design, color, locale }: CardProps) {
  return (
    <View style={{ flex: 1, gap: 12 }}>
      {p.image !== null && <Photo src={p.image} th={th} style={{ height: p.gallery.length ? 330 : 400, borderRadius: design === 'boutique' ? 0 : 10 }} />}
      {p.gallery.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 8, height: 86 }}>
          {p.gallery.map((g, i) => (
            <Photo key={i} src={g} th={th} style={{ flexGrow: 1, flexBasis: 0, borderRadius: design === 'boutique' ? 0 : 6 }} />
          ))}
        </View>
      )}
      <View style={{ gap: 6, alignItems: design === 'boutique' ? 'center' : 'flex-start' }}>
        <Name p={p} th={th} design={design} size={22} />
        <Meta p={p} th={th} locale={locale} />
        <Price p={p} th={th} design={design} color={color} size={20} />
      </View>
      {p.description && <Text style={{ fontSize: 10, lineHeight: 1.55, maxLines: 12, textOverflow: 'ellipsis' }}>{p.description}</Text>}
      <Attributes p={p} th={th} />
      {p.variants && (
        <Text style={{ fontSize: 9.5 }}>
          <Text style={{ fontFamily: th.bold }}>{locale === 'en' ? 'Options: ' : 'Opciones: '}</Text>
          {p.variants}
        </Text>
      )}
      {p.note && (
        <View style={{ borderLeftWidth: 3, borderLeftColor: color, paddingLeft: 10, paddingVertical: 4 }}>
          <Text style={{ fontSize: 10, lineHeight: 1.5, fontFamily: th.italic }}>{p.note}</Text>
        </View>
      )}
    </View>
  )
}

/** Product attributes and the business's own fields, as label/value lines. */
function Attributes({ p, th }: Pick<CardProps, 'p' | 'th'>) {
  const lines = [...p.attributes, ...p.fields]
  if (!lines.length && !p.tags.length) return null
  return (
    <View style={{ gap: 2 }}>
      {lines.map((l, i) => (
        <Text key={i} style={{ fontSize: 8.5 }}>
          {l.label ? <Text style={{ fontFamily: th.bold }}>{l.label}: </Text> : null}
          {l.value}
        </Text>
      ))}
      {p.tags.length > 0 && <Text style={{ fontSize: 7.5, color: th.muted }}>#{p.tags.join('  #')}</Text>}
    </View>
  )
}

/** Compact list row: small photo, name, details, price on the right. */
function RowCard({ p, th, design, color, locale }: CardProps) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 0.5, borderBottomColor: th.line, paddingVertical: 4 }}>
      {p.image !== null && <Photo src={p.image} th={th} style={{ width: 54, height: 54, borderRadius: design === 'boutique' ? 0 : 5 }} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Name p={p} th={th} design="classic" size={10} lines={1} />
        <Meta p={p} th={th} locale={locale} />
        {p.description && <Text style={{ fontSize: 7.5, color: th.muted, maxLines: 1, textOverflow: 'ellipsis' }}>{p.description}</Text>}
        {p.variants && <Text style={{ fontSize: 7, color: th.muted, maxLines: 1, textOverflow: 'ellipsis' }}>{p.variants}</Text>}
      </View>
      <View style={{ alignItems: 'flex-end', maxWidth: 140 }}>
        <Price p={p} th={th} design={design} color={color} size={11} />
      </View>
    </View>
  )
}

function Payments({ payments, th, design, color, locale }: { payments: NonNullable<PdfData['payments']> } & Omit<CardProps, 'p'>) {
  return (
    <View style={{ gap: 12 }}>
      <SectionTitle title={locale === 'en' ? 'Payment methods' : 'Formas de pago'} th={th} design={design} color={color} />
      {payments.text && <Text style={{ fontSize: 10.5, lineHeight: 1.6 }}>{payments.text}</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {payments.list.map((m, i) => (
          <View key={i} wrap={false} style={{ width: '31%', ...th.card, borderWidth: 1, borderColor: th.line, padding: 10, gap: 6, alignItems: 'center' }}>
            <Text style={{ fontFamily: th.bold, fontSize: 11, textAlign: 'center' }}>{m.name}</Text>
            {m.qr && <Image src={m.qr} style={{ width: 110, height: 110, objectFit: 'contain' }} />}
            {m.instructions && <Text style={{ fontSize: 8, color: th.muted, textAlign: 'center', lineHeight: 1.4 }}>{m.instructions}</Text>}
          </View>
        ))}
      </View>
    </View>
  )
}
