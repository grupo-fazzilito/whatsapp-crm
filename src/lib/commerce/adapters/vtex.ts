import 'server-only'
import { fetchJson, IntegrationError, normalizeBaseUrl, num, plainText, str } from '../net'
import type { ExternalOrder, ExternalOrderStatus, ExternalProduct } from '../types'
import { THIRTY_DAYS_MS, type StoreAdapter } from './types'

// VTEX with an application key the store creates (Account settings →
// Application keys) with catalog and OMS read access.

type Row = Record<string, unknown>

const STATUS: Record<string, ExternalOrderStatus> = {
  'order-created': 'pending',
  'order-accepted': 'pending',
  'payment-pending': 'pending',
  'on-order-completed': 'pending',
  'payment-approved': 'confirmed',
  'window-to-cancel': 'confirmed',
  'ready-for-handling': 'confirmed',
  'start-handling': 'preparing',
  handling: 'preparing',
  invoiced: 'shipped',
  'cancellation-requested': 'cancelled',
  canceled: 'cancelled',
  cancelled: 'cancelled',
}

export function vtexStatus(s: unknown): ExternalOrderStatus {
  return STATUS[String(s)] ?? 'confirmed'
}

/** One product of the catalog search (/api/catalog_system/pub/products/search). */
export function vtexProduct(p: Row): ExternalProduct {
  const items = Array.isArray(p.items) ? (p.items as Row[]) : []
  const offer = (it: Row) => (((it.sellers as Row[] | undefined)?.[0]?.commertialOffer ?? {}) as Row)
  const first = items[0] ?? {}
  const price = num(offer(first).Price)
  const list = num(offer(first).ListPrice)
  const variants = items.length > 1
    ? items.map((it) => ({
        externalId: String(it.itemId),
        name: str(it.name) ?? `#${it.itemId}`,
        sku: str((it.referenceId as Row[] | undefined)?.[0]?.Value) ?? str(it.ean),
        price: num(offer(it).Price),
        stock: num(offer(it).AvailableQuantity),
        active: offer(it).IsAvailable !== false,
      }))
    : []
  const stock = items.reduce((a, it) => a + (num(offer(it).AvailableQuantity) ?? 0), 0)
  return {
    externalId: String(p.productId),
    name: str(p.productName) ?? `#${p.productId}`,
    description: plainText(p.description),
    price,
    compareAtPrice: list !== null && price !== null && list > price ? list : null,
    currency: null,
    sku: str(p.productReference) ?? str((first.referenceId as Row[] | undefined)?.[0]?.Value),
    stock,
    images: ((first.images as Row[] | undefined) ?? []).map((i) => str(i.imageUrl)).filter((x): x is string => !!x).slice(0, 10),
    url: str(p.link),
    active: true,
    variants,
  }
}

const cents = (v: unknown) => Math.round(num(v) ?? 0) / 100

export function vtexOrder(o: Row, adminBase: string): ExternalOrder {
  const client = (o.clientProfileData ?? {}) as Row
  const address = (((o.shippingData ?? {}) as Row).address ?? {}) as Row
  const totals = Array.isArray(o.totals) ? (o.totals as Row[]) : []
  const total = (id: string) => cents(totals.find((t) => t.id === id)?.value)
  const items = (Array.isArray(o.items) ? (o.items as Row[]) : []).map((it) => {
    const qty = Math.max(1, Math.round(num(it.quantity) ?? 1))
    const unit = cents(it.sellingPrice ?? it.price)
    return { name: str(it.name) ?? '—', sku: str(it.refId), quantity: qty, unitPrice: unit, total: Math.round(unit * qty * 100) / 100, productExternalId: str(it.productId) }
  })
  return {
    externalId: String(o.orderId),
    reference: String(o.sequence ?? o.orderId),
    createdAt: str(o.creationDate) ?? new Date().toISOString(),
    status: vtexStatus(o.status),
    paid: ['payment-approved', 'ready-for-handling', 'start-handling', 'handling', 'invoiced', 'window-to-cancel'].includes(String(o.status)),
    currency: str(((o.storePreferencesData ?? {}) as Row).currencyCode),
    subtotal: total('Items'),
    shipping: total('Shipping'),
    discount: Math.abs(total('Discounts')),
    total: cents(o.value),
    customer: {
      name: [str(client.firstName), str(client.lastName)].filter(Boolean).join(' ') || null,
      phone: str(client.phone),
      email: str(client.email),
      document: str(client.document),
    },
    address: [address.street, address.number, address.complement, address.neighborhood, address.city, address.state].map(str).filter(Boolean).join(', ') || null,
    items,
    url: `${adminBase}/admin/orders/${o.orderId}`,
  }
}

export function vtexAdapter(config: Row, secrets: Record<string, string>): StoreAdapter {
  const account = String(config.account ?? '').trim().toLowerCase()
  if (!/^[a-z0-9-]{2,60}$/.test(account)) throw new IntegrationError('invalid_url', 'Invalid VTEX account name')
  const environment = String(config.environment ?? '').trim() || 'vtexcommercestable'
  if (!/^[a-z0-9-]{2,40}$/.test(environment)) throw new IntegrationError('invalid_url', 'Invalid VTEX environment')
  const base = `https://${account}.${environment}.com.br`
  const adminBase = `https://${account}.myvtex.com`
  const storeUrl = config.store_url ? normalizeBaseUrl(config.store_url) : null
  const headers = { 'X-VTEX-API-AppKey': secrets.app_key ?? '', 'X-VTEX-API-AppToken': secrets.app_token ?? '' }
  if (!headers['X-VTEX-API-AppKey'] || !headers['X-VTEX-API-AppToken']) throw new IntegrationError('auth', 'Missing AppKey / AppToken')

  const get = <T>(path: string) => fetchJson<T>(`${base}${path}`, { headers })

  return {
    async test() {
      await get('/api/oms/pvt/orders?per_page=1')
      return { name: account }
    },
    async *products() {
      // The search window is capped at 2,500 products.
      for (let from = 0; from < 2500; from += 50) {
        const { data } = await get<Row[]>(`/api/catalog_system/pub/products/search?_from=${from}&_to=${from + 49}`)
        const page = (data ?? []).map(vtexProduct).map((p) => (storeUrl && p.url && p.url.startsWith('/') ? { ...p, url: `${storeUrl}${p.url}` } : p))
        yield page
        if ((data ?? []).length < 50) return
      }
    },
    async ordersSince(since, max, known) {
      // Orders created in the window; recent ones are read again to catch status changes.
      const from = new Date(Math.min(Date.now() - 3 * 86_400_000, (since ?? new Date(Date.now() - THIRTY_DAYS_MS)).getTime()))
      const range = encodeURIComponent(`creationDate:[${from.toISOString()} TO ${new Date().toISOString()}]`)
      const ids: string[] = []
      // A repeated order with the same status needs no detail call.
      for (let page = 1; ids.length < max && page <= 30; page++) {
        const { data } = await get<{ list?: Row[]; paging?: Row }>(`/api/oms/pvt/orders?f_creationDate=${range}&per_page=100&page=${page}&orderBy=creationDate,asc`)
        for (const o of data?.list ?? []) if (!known?.(String(o.orderId), vtexStatus(o.status))) ids.push(String(o.orderId))
        if (page >= (num(data?.paging?.pages) ?? 1)) break
      }
      const out: ExternalOrder[] = []
      for (const id of ids.slice(0, max)) {
        const { data } = await get<Row>(`/api/oms/pvt/orders/${encodeURIComponent(id)}`)
        if (data) out.push(vtexOrder(data, adminBase))
      }
      return out
    },
  }
}
