import 'server-only'
import { fetchJson, IntegrationError, normalizeBaseUrl, num, plainText, str } from '../net'
import type { ExternalOrder, ExternalOrderStatus, ExternalProduct } from '../types'
import { THIRTY_DAYS_MS, type StoreAdapter } from './types'

// PrestaShop webservice with a key the store creates (Advanced parameters →
// Webservice), with GET on products, stock_availables, orders, customers
// and addresses. JSON output (PrestaShop 1.7+).

type Row = Record<string, unknown>

/** Default order states of a PrestaShop install. */
const STATES: Record<string, ExternalOrderStatus> = {
  '1': 'pending',
  '2': 'confirmed',
  '3': 'preparing',
  '4': 'shipped',
  '5': 'delivered',
  '6': 'cancelled',
  '7': 'cancelled',
  '8': 'cancelled',
  '9': 'preparing',
  '10': 'pending',
  '11': 'confirmed',
  '12': 'preparing',
  '13': 'pending',
}
const PAID = new Set(['2', '3', '4', '5', '9', '11', '12'])

export function prestaStatus(s: unknown): ExternalOrderStatus {
  return STATES[String(s)] ?? 'confirmed'
}

/** Multilanguage field → its first value. */
export function ml(v: unknown): string | null {
  if (Array.isArray(v)) return str((v[0] as Row | undefined)?.value)
  return str(v)
}

/** Public image path: /img/p/1/2/3/123.jpg */
export function prestaImage(shop: string, imageId: unknown): string | null {
  const id = String(imageId ?? '').replace(/\D/g, '')
  return id ? `${shop}/img/p/${id.split('').join('/')}/${id}.jpg` : null
}

export function prestaProduct(p: Row, shop: string, stock: Map<string, number>): ExternalProduct {
  const assoc = (p.associations ?? {}) as Row
  const images = (Array.isArray(assoc.images) ? (assoc.images as Row[]) : []).map((i) => prestaImage(shop, i.id)).filter((x): x is string => !!x)
  const id = String(p.id)
  return {
    externalId: id,
    name: ml(p.name) ?? `#${id}`,
    description: plainText(ml(p.description_short)) ?? plainText(ml(p.description)),
    // `final` = price with taxes and discounts (asked for in the query); `price` is without tax.
    price: num(p.final) ?? num(p.price),
    compareAtPrice: null,
    currency: null,
    sku: str(p.reference),
    stock: stock.has(id) ? stock.get(id)! : null,
    images: images.slice(0, 10),
    url: `${shop}/index.php?controller=product&id_product=${id}`,
    active: String(p.active) === '1',
    variants: [],
  }
}

export function prestaAdapter(config: Row, secrets: Record<string, string>): StoreAdapter {
  const shop = normalizeBaseUrl(config.url)
  const key = secrets.api_key ?? ''
  if (!key) throw new IntegrationError('auth', 'Missing webservice key')
  const headers = { authorization: `Basic ${Buffer.from(`${key}:`).toString('base64')}`, 'output-format': 'JSON' }

  const get = async <T>(resource: string, params: Record<string, string>) => {
    const u = new URL(`${shop}/api/${resource}`)
    u.searchParams.set('output_format', 'JSON')
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v)
    return (await fetchJson<T>(u.toString(), { headers })).data
  }

  async function stockFor(ids: string[]): Promise<Map<string, number>> {
    const out = new Map<string, number>()
    if (!ids.length) return out
    const data = await get<{ stock_availables?: Row[] }>('stock_availables', {
      display: '[id_product,id_product_attribute,quantity]',
      'filter[id_product]': `[${ids.join('|')}]`,
      'filter[id_product_attribute]': '[0]',
    }).catch(() => null)
    for (const s of data?.stock_availables ?? []) out.set(String(s.id_product), Math.max(0, Math.round(num(s.quantity) ?? 0)))
    return out
  }

  const cache = new Map<string, Row | null>()
  async function one(resource: string, id: unknown): Promise<Row | null> {
    const k = `${resource}:${id}`
    if (!id || String(id) === '0') return null
    if (!cache.has(k)) {
      const singular = resource.replace(/es$/, '').replace(/s$/, '')
      const data = await get<Row>(`${resource}/${id}`, {}).catch(() => null)
      cache.set(k, ((data?.[singular] ?? data?.[resource]) as Row | undefined) ?? null)
    }
    return cache.get(k) ?? null
  }

  return {
    async test() {
      await get('products', { display: '[id]', limit: '1' })
      return { name: new URL(shop).hostname }
    },
    async *products() {
      for (let offset = 0; offset < 20_000; offset += 100) {
        const data = await get<{ products?: Row[] } | []>('products', {
          display: 'full',
          limit: `${offset},100`,
          'price[final][use_tax]': '1',
          'price[final][use_reduction]': '1',
        })
        const rows = Array.isArray(data) ? [] : (data.products ?? [])
        const stock = await stockFor(rows.map((p) => String(p.id)))
        yield rows.map((p) => prestaProduct(p, shop, stock))
        if (rows.length < 100) return
      }
    },
    async ordersSince(since, max, known) {
      const from = since ?? new Date(Date.now() - THIRTY_DAYS_MS)
      const fmt = (d: Date) => d.toISOString().slice(0, 19).replace('T', ' ')
      const data = await get<{ orders?: Row[] } | []>('orders', {
        display: 'full',
        date: '1',
        'filter[date_upd]': `[${fmt(from)},${fmt(new Date(Date.now() + 86_400_000))}]`,
        sort: '[date_upd_ASC]',
        limit: String(max),
      })
      const rows = Array.isArray(data) ? [] : (data.orders ?? [])
      const out: ExternalOrder[] = []
      for (const o of rows) {
        const status = prestaStatus(o.current_state)
        if (known?.(String(o.id), status)) continue
        const [customer, address] = await Promise.all([one('customers', o.id_customer), one('addresses', o.id_address_delivery)])
        const rowsOf = (((o.associations ?? {}) as Row).order_rows ?? []) as Row[]
        const items = rowsOf.map((r) => {
          const qty = Math.max(1, Math.round(num(r.product_quantity) ?? 1))
          const unit = num(r.unit_price_tax_incl) ?? num(r.product_price) ?? 0
          return { name: str(r.product_name) ?? '—', sku: str(r.product_reference), quantity: qty, unitPrice: unit, total: Math.round(unit * qty * 100) / 100, productExternalId: str(r.product_id) }
        })
        out.push({
          externalId: String(o.id),
          reference: str(o.reference) ?? String(o.id),
          createdAt: str(o.date_add) ? new Date(`${String(o.date_add).replace(' ', 'T')}Z`).toISOString() : new Date().toISOString(),
          status,
          paid: PAID.has(String(o.current_state)),
          currency: null,
          subtotal: num(o.total_products_wt) ?? items.reduce((a, i) => a + i.total, 0),
          shipping: num(o.total_shipping_tax_incl) ?? num(o.total_shipping) ?? 0,
          discount: num(o.total_discounts_tax_incl) ?? num(o.total_discounts) ?? 0,
          total: num(o.total_paid_tax_incl) ?? num(o.total_paid) ?? 0,
          customer: {
            name: [str(customer?.firstname), str(customer?.lastname)].filter(Boolean).join(' ') || null,
            phone: str(address?.phone_mobile) ?? str(address?.phone),
            email: str(customer?.email),
            document: str(address?.dni) ?? str(address?.vat_number),
          },
          address: [address?.address1, address?.address2, address?.city].map(str).filter(Boolean).join(', ') || null,
          items,
          url: null,
        })
      }
      return out
    },
  }
}
