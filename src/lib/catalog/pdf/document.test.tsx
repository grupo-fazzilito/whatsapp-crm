import { describe, expect, it } from 'vitest'
import { renderToBuffer } from '@react-pdf/renderer'
import sharp from 'sharp'
import { writeFileSync } from 'node:fs'
import { CatalogDocument } from './document'
import { DEFAULT_PDF_CONFIG, normalizePdfConfig, PDF_DESIGNS, PDF_LAYOUTS } from './config'
import type { PdfData, PdfProduct } from './data'

const photo = async (hue: string) =>
  `data:image/jpeg;base64,${(await sharp({ create: { width: 400, height: 400, channels: 3, background: hue } }).jpeg().toBuffer()).toString('base64')}`

async function sample(): Promise<PdfData> {
  const colors = ['#f59e0b', '#3b82f6', '#ef4444', '#10b981', '#8b5cf6', '#ec4899']
  const imgs = await Promise.all(colors.map(photo))
  const product = (i: number): PdfProduct => ({
    id: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`,
    name: i % 3 ? `Polo algodón pima ${i}` : `Casaca impermeable con capucha y forro polar, edición ${i}`,
    category: i < 7 ? 'Ropa' : 'Accesorios',
    price: 'S/ 89.90',
    compare_at: i % 2 ? 'S/ 119.90' : null,
    sku: `SKU-${i}`,
    stock: '12',
    description: 'Tejido suave y fresco, ideal para el día a día. Lavable a máquina, no destiñe. Disponible en varios colores y tallas.',
    variants: 'S · M · L · XL',
    attributes: [{ label: 'Material', value: 'Algodón pima' }],
    tags: ['nuevo'],
    image: imgs[i % imgs.length],
    gallery: i === 1 ? imgs.slice(1, 4) : [],
    note: i === 1 ? 'Envío gratis en Lima por compras desde S/ 150.' : null,
    fields: i === 1 ? [{ label: 'Garantía', value: '30 días' }] : [],
  })
  const all = Array.from({ length: 12 }, (_, i) => product(i + 1))
  return {
    locale: 'es',
    color: '#10b981',
    business: 'Tienda Ejemplo',
    logo: await photo('#0f172a'),
    background: null,
    cover: { title: 'Catálogo de verano', subtitle: 'Nueva colección 2027', date: 'diciembre de 2026' },
    header: 'Tienda Ejemplo',
    footer: '987 654 321  ·  tiendaejemplo.pe  ·  Av. Larco 123, Miraflores',
    pageNumbers: true,
    intro: 'Bienvenido a nuestro catálogo. Pedidos por WhatsApp.',
    outro: 'Precios incluyen IGV. Delivery a todo Lima.',
    payments: { list: [{ name: 'Yape', instructions: 'Al 987 654 321', qr: await photo('#6d28d9') }, { name: 'Transferencia BCP', instructions: 'Cta. 191-12345678-0-12', qr: null }], text: null },
    sections: [
      { title: 'Ropa', products: all.slice(0, 6) },
      { title: 'Accesorios', products: all.slice(6) },
    ],
    total: all.length,
    branding: { text: 'Generado por Whasalia.com · CRM Free Forever para WhatsApp, Instagram, Messenger y más', url: 'https://whasalia.com/' },
  }
}

describe('catalog PDF', () => {
  it('normalizes any input to a valid config', () => {
    expect(normalizePdfConfig(null)).toEqual(DEFAULT_PDF_CONFIG)
    const c = normalizePdfConfig({ design: 'boutique', layout: 6, color: { mode: 'custom', value: 'red' }, logo: { mode: 'custom', url: 'javascript:alert(1)' }, items: { 'not-a-uuid': { note: 'x' }, '00000000-0000-0000-0000-000000000001': { note: 'Hola', gallery: ['https://a.pe/1.jpg', 'ftp://x'] } } })
    expect(c.design).toBe('boutique')
    expect(c.layout).toBe('6')
    expect(c.color.value).toBe(DEFAULT_PDF_CONFIG.color.value)
    expect(c.logo.url).toBe('')
    expect(Object.keys(c.items)).toEqual(['00000000-0000-0000-0000-000000000001'])
    expect(c.items['00000000-0000-0000-0000-000000000001'].gallery).toEqual(['https://a.pe/1.jpg'])
  })

  it('renders every design and layout', { timeout: 120_000 }, async () => {
    const data = await sample()
    const out = process.env.CATALOG_PDF_OUT
    for (const design of PDF_DESIGNS)
      for (const layout of PDF_LAYOUTS) {
        const buf = await renderToBuffer(<CatalogDocument data={data} design={design} layout={layout} />)
        expect(buf.subarray(0, 4).toString()).toBe('%PDF')
        if (out) writeFileSync(`${out}/${design}-${layout}.pdf`, buf)
      }
  })
})
