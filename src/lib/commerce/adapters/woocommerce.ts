import 'server-only'
import { fetchJson, IntegrationError, normalizeBaseUrl, num, plainText, str } from '../net'
import type { ExternalOrder, ExternalOrderStatus, ExternalProduct } from '../types'
import { THIRTY_DAYS_MS, type StoreAdapter } from './types'

// WooCommerce REST API v3 with the store's own REST keys
// (WooCommerce → Settings → Advanced → REST API, read access).

type Row = Record<string, unknown>

const STATUS: Record<string, ExternalOrderStatus> = {
  pending: 'pending',
  'on-hold': 'pending',
  'checkout-draft': 'pending',
  processing: 'confirmed',
  completed: 'delivered',
  cancelled: 'cancelled',
  refunded: 'cancelled',
  failed: 'cancelled',
}

export function wooStatus(s: unknown): ExternalOrderStatus {
  return STATUS[String(s)] ?? 'confirmed'
}

export function wooProduct(p: Row, variations: Row[] = []): ExternalProduct {
  const managed = p.manage_stock === true
  const stock = managed ? num(p.stock_quantity) : p.stock_status === 'outofstock' ? 0 : null
  const price = num(p.price)
  const regular = num(p.regular_price)
  return {
    externalId: String(p.id),
    name: str(p.name) ?? `#${p.id}`,
    description: plainText(p.short_description) ?? plainText(p.description),
    price,
    compareAtPrice: regular !== null && price !== null && regular > price ? regular : null,
    currency: null,
    sku: str(p.sku),
    stock,
    images: (Array.isArray(p.images) ? (p.images as Row[]) : []).map((i) => str(i.src)).filter((x): x is string => !!x).slice(0, 10),
    url: str(p.permalink),
    active: p.status === 'publish' && p.catalog_visibility !== 'hidden',
    variants: variations.map((v) => ({
      externalId: String(v.id),
      name:
        (Array.isArray(v.attributes) ? (v.attributes as Row[]) : [])
          .map((a) => str(a.option))
          .filter(Boolean)
          .join(' / ') || `#${v.id}`,
      sku: str(v.sku),
      price: num(v.price),
      stock: v.manage_stock === true ? num(v.stock_quantity) : v.stock_status === 'outofstock' ? 0 : null,
      active: v.status !== 'private' && v.purchasable !== false,
    })),
  }
}

export function wooOrder(o: Row, base: string): ExternalOrder {
  const billing = (o.billing ?? {}) as Row
  const shipping = (o.shipping ?? {}) as Row
  const name = [str(billing.first_name), str(billing.last_name)].filter(Boolean).join(' ') || null
  const addr = [shipping.address_1 ?? billing.address_1, shipping.address_2 ?? billing.address_2, shipping.city ?? billing.city, shipping.state ?? billing.state]
    .map(str)
    .filter(Boolean)
    .join(', ')
  const items = (Array.isArray(o.line_items) ? (o.line_items as Row[]) : []).map((l) => {
    const qty = Math.max(1, Math.round(num(l.quantity) ?? 1))
    const total = (num(l.total) ?? 0) + (num(l.total_tax) ?? 0)
    return { name: str(l.name) ?? '—', sku: str(l.sku), quantity: qty, unitPrice: Math.round((total / qty) * 100) / 100, total, productExternalId: l.product_id ? String(l.product_id) : null }
  })
  return {
    externalId: String(o.id),
    reference: String(o.number ?? o.id),
    createdAt: str(o.date_created_gmt) ? `${o.date_created_gmt}Z` : (str(o.date_created) ?? new Date().toISOString()),
    status: wooStatus(o.status),
    paid: !!o.date_paid || o.status === 'processing' || o.status === 'completed',
    currency: str(o.currency),
    subtotal: items.reduce((a, i) => a + i.total, 0),
    shipping: (num(o.shipping_total) ?? 0) + (num(o.shipping_tax) ?? 0),
    discount: (num(o.discount_total) ?? 0) + (num(o.discount_tax) ?? 0),
    total: num(o.total) ?? 0,
    customer: { name, phone: str(billing.phone), email: str(billing.email), document: null },
    address: addr || null,
    items,
    url: `${base}/wp-admin/post.php?post=${o.id}&action=edit`,
  }
}

export function wooAdapter(config: Row, secrets: Record<string, string>): StoreAdapter {
  const base = normalizeBaseUrl(config.url)
  const api = `${base}/wp-json/wc/v3`
  const ck = secrets.consumer_key ?? ''
  const cs = secrets.consumer_secret ?? ''
  if (!ck || !cs) throw new IntegrationError('auth', 'Missing REST API keys')
  // Some hosts drop the Authorization header: then the keys go in the query string.
  let queryAuth = false

  async function get<T>(path: string, params: Record<string, string | number> = {}) {
    const u = new URL(`${api}${path}`)
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v))
    const basic = { authorization: `Basic ${Buffer.from(`${ck}:${cs}`).toString('base64')}` }
    if (queryAuth) {
      u.searchParams.set('consumer_key', ck)
      u.searchParams.set('consumer_secret', cs)
      return fetchJson<T>(u.toString())
    }
    try {
      return await fetchJson<T>(u.toString(), { headers: basic })
    } catch (err) {
      if (err instanceof IntegrationError && err.code === 'auth') {
        queryAuth = true
        return get<T>(path, params)
      }
      throw err
    }
  }

  return {
    async test() {
      await get('/products', { per_page: 1 })
      const site = await fetchJson<Row>(`${base}/wp-json/`).catch(() => null)
      return { name: str(site?.data?.name) }
    },
    async *products() {
      for (let page = 1; page <= 200; page++) {
        const { data, headers } = await get<Row[]>('/products', { per_page: 100, page, status: 'any' })
        const out: ExternalProduct[] = []
        for (const p of data ?? []) {
          if (p.status === 'trash') continue
          let variations: Row[] = []
          if (p.type === 'variable') variations = (await get<Row[]>(`/products/${p.id}/variations`, { per_page: 100 })).data ?? []
          out.push(wooProduct(p, variations))
        }
        yield out
        const pages = Number(headers.get('x-wp-totalpages') ?? 1)
        if (page >= pages || (data ?? []).length < 100) return
      }
    },
    async ordersSince(since, max) {
      const after = (since ?? new Date(Date.now() - THIRTY_DAYS_MS)).toISOString().slice(0, 19)
      const out: ExternalOrder[] = []
      for (let page = 1; out.length < max; page++) {
        const { data, headers } = await get<Row[]>('/orders', { per_page: 100, page, modified_after: after, orderby: 'date', order: 'asc', dates_are_gmt: 'true' })
        for (const o of data ?? []) if (o.status !== 'checkout-draft' && o.status !== 'trash') out.push(wooOrder(o, base))
        if (page >= Number(headers.get('x-wp-totalpages') ?? 1)) break
      }
      return out.slice(0, max)
    },
  }
}
