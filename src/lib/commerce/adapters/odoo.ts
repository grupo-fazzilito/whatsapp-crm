import 'server-only'
import { fetchJson, IntegrationError, normalizeBaseUrl, num, plainText, str } from '../net'
import type { ExternalProduct } from '../types'

// Odoo through its external JSON-RPC API (/jsonrpc, Odoo 14–19; Odoo plans
// it until Odoo 22 / Odoo Online 21.1). Login + API key of an Odoo user.
// On Odoo Online the external API needs the Custom plan.

type Row = Record<string, unknown>

export interface OdooClient {
  test(): Promise<{ name: string | null; version: string | null }>
  products(): AsyncGenerator<ExternalProduct[]>
  /** Finds the customer by phone/email (or creates it) and returns its id. */
  partner(input: { name: string; phone: string | null; email: string | null; vat: string | null }): Promise<number>
  /** New quotation (sale.order). Lines without an Odoo product use the given fallback product. */
  createQuotation(input: { partnerId: number; reference: string; note: string | null; lines: { productId: number | null; name: string; quantity: number; unitPrice: number }[] }): Promise<{ id: number; name: string | null }>
  orderUrl(id: number): string
}

/**
 * An Odoo product. Odoo images are private unless published on its website,
 * so none are taken. Services have no stock.
 */
export function odooProduct(p: Row): ExternalProduct {
  return {
    externalId: String(p.id),
    name: str(p.name) ?? `#${p.id}`,
    description: plainText(p.description_sale),
    price: num(p.list_price),
    compareAtPrice: null,
    currency: null,
    sku: str(p.default_code),
    stock: p.type === 'service' ? null : Math.max(0, Math.round(num(p.qty_available) ?? 0)),
    images: [],
    url: null,
    active: p.active !== false,
    variants: [],
  }
}

/** Link to a quotation (sale.order) in the business's Odoo; null when the address is unusable. */
export function odooOrderUrl(config: Row, id: number): string | null {
  try {
    return `${normalizeBaseUrl(config.url)}/web#id=${id}&model=sale.order&view_type=form`
  } catch {
    return null
  }
}

export function odooClient(config: Row, secrets: Record<string, string>): OdooClient {
  const base = normalizeBaseUrl(config.url)
  const db = String(config.database ?? '').trim()
  const login = String(config.username ?? '').trim()
  const key = secrets.api_key ?? ''
  if (!db || !login || !key) throw new IntegrationError('auth', 'Missing database, user or API key')
  let uid: number | null = null
  let rpcId = 0

  async function rpc<T>(service: 'common' | 'object', method: string, args: unknown[]): Promise<T> {
    const { data } = await fetchJson<{ result?: T; error?: { message?: string; data?: { name?: string; message?: string } } }>(`${base}/jsonrpc`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params: { service, method, args }, id: ++rpcId }),
    })
    if (data?.error) {
      const name = data.error.data?.name ?? ''
      const msg = data.error.data?.message ?? data.error.message ?? 'Odoo error'
      throw new IntegrationError(/AccessDenied|AccessError/.test(name) ? 'auth' : 'provider', msg.slice(0, 300))
    }
    return data?.result as T
  }

  async function login_(): Promise<number> {
    if (uid) return uid
    const r = await rpc<number | false>('common', 'authenticate', [db, login, key, {}])
    if (!r) throw new IntegrationError('auth', 'Odoo rejected the user or API key (check the database name too).')
    uid = r
    return r
  }

  async function call<T>(model: string, method: string, args: unknown[], kwargs: Row = {}): Promise<T> {
    const u = await login_()
    return rpc<T>('object', 'execute_kw', [db, u, key, model, method, args, kwargs])
  }

  return {
    async test() {
      const version = await rpc<Row>('common', 'version', []).catch(() => null)
      await login_()
      const company = await call<Row[]>('res.company', 'search_read', [[]], { fields: ['name'], limit: 1 }).catch(() => [])
      return { name: str(company[0]?.name), version: str(version?.server_version) }
    },
    async *products() {
      const fields = ['id', 'name', 'default_code', 'list_price', 'qty_available', 'type', 'active', 'description_sale']
      for (let offset = 0; offset < 20_000; offset += 200) {
        const rows = await call<Row[]>('product.product', 'search_read', [[['sale_ok', '=', true]]], { fields, limit: 200, offset, order: 'id asc' })
        yield rows.map((p) => odooProduct(p))
        if (rows.length < 200) return
      }
    },
    async partner(input) {
      const domain: unknown[] = []
      if (input.phone) domain.push(['phone', 'ilike', input.phone.replace(/^\+/, '').slice(-9)])
      if (input.email) domain.push(['email', '=ilike', input.email])
      if (domain.length) {
        const or = domain.length === 2 ? ['|', ...domain] : domain
        const ids = await call<number[]>('res.partner', 'search', [or], { limit: 1 })
        if (ids[0]) return ids[0]
      }
      const vals: Row = { name: input.name || input.phone || input.email || 'Cliente Whasalia' }
      if (input.phone) vals.phone = input.phone
      if (input.email) vals.email = input.email
      if (input.vat) vals.vat = input.vat
      return call<number>('res.partner', 'create', [vals])
    },
    async createQuotation(input) {
      let fallback: number | null = null
      const lines: unknown[] = []
      for (const l of input.lines) {
        let productId = l.productId
        if (!productId) {
          if (!fallback) {
            const found = await call<number[]>('product.product', 'search', [[['default_code', '=', 'WHASALIA']]], { limit: 1 })
            fallback = found[0] ?? (await call<number>('product.product', 'create', [{ name: 'Venta Whasalia', default_code: 'WHASALIA', list_price: 0, sale_ok: true }]))
          }
          productId = fallback
        }
        lines.push([0, 0, { product_id: productId, name: l.name, product_uom_qty: l.quantity, price_unit: l.unitPrice }])
      }
      const id = await call<number>('sale.order', 'create', [{ partner_id: input.partnerId, client_order_ref: input.reference, note: input.note ?? false, order_line: lines }])
      const read = await call<Row[]>('sale.order', 'read', [[id]], { fields: ['name'] }).catch(() => [])
      return { id, name: str(read[0]?.name) }
    },
    orderUrl(id) {
      return `${base}/web#id=${id}&model=sale.order&view_type=form`
    },
  }
}
