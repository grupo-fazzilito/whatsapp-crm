// Business integrations (online stores, Odoo, Nubefact): shared types and
// the providers' public metadata. Pure — safe on the client.

export const STORE_PROVIDERS = ['woocommerce', 'vtex', 'prestashop'] as const
export type StoreProvider = (typeof STORE_PROVIDERS)[number]
export const BUSINESS_PROVIDERS = [...STORE_PROVIDERS, 'odoo', 'nubefact'] as const
export type BusinessProvider = (typeof BUSINESS_PROVIDERS)[number]

export function isBusinessProvider(v: unknown): v is BusinessProvider {
  return typeof v === 'string' && (BUSINESS_PROVIDERS as readonly string[]).includes(v)
}

/** A field the business fills to connect a provider. */
export interface ProviderField {
  key: string
  /** Stored encrypted and never sent back to the browser. */
  secret?: boolean
  /** Shown as a URL input. */
  url?: boolean
  optional?: boolean
}

export const PROVIDER_FIELDS: Record<BusinessProvider, ProviderField[]> = {
  woocommerce: [{ key: 'url', url: true }, { key: 'consumer_key', secret: true }, { key: 'consumer_secret', secret: true }],
  vtex: [{ key: 'account' }, { key: 'environment', optional: true }, { key: 'store_url', url: true, optional: true }, { key: 'app_key', secret: true }, { key: 'app_token', secret: true }],
  prestashop: [{ key: 'url', url: true }, { key: 'api_key', secret: true }],
  odoo: [{ key: 'url', url: true }, { key: 'database' }, { key: 'username' }, { key: 'api_key', secret: true }],
  nubefact: [
    { key: 'route', url: true, secret: true },
    { key: 'token', secret: true },
    { key: 'serie_boleta' },
    { key: 'serie_factura' },
  ],
}

/** What each provider does in Whasalia. */
export const PROVIDER_CAPS: Record<BusinessProvider, { products: boolean; orders: boolean; exportOrders?: boolean; invoices?: boolean }> = {
  woocommerce: { products: true, orders: true },
  vtex: { products: true, orders: true },
  prestashop: { products: true, orders: true },
  odoo: { products: true, orders: false, exportOrders: true },
  nubefact: { products: false, orders: false, invoices: true },
}

export interface ExternalVariant {
  externalId: string
  name: string
  sku: string | null
  price: number | null
  stock: number | null
  active: boolean
}

export interface ExternalProduct {
  externalId: string
  name: string
  description: string | null
  /** Final price customers pay (tax included where the store shows it so). */
  price: number | null
  compareAtPrice: number | null
  currency: string | null
  sku: string | null
  /** null = the store doesn't track stock for it. */
  stock: number | null
  images: string[]
  url: string | null
  active: boolean
  variants: ExternalVariant[]
}

export type ExternalOrderStatus = 'pending' | 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled'

export interface ExternalOrderItem {
  name: string
  sku: string | null
  quantity: number
  unitPrice: number
  total: number
  productExternalId: string | null
}

export interface ExternalOrder {
  externalId: string
  /** The store's own order number, shown to people. */
  reference: string
  createdAt: string
  status: ExternalOrderStatus
  paid: boolean
  currency: string | null
  subtotal: number
  shipping: number
  discount: number
  total: number
  customer: { name: string | null; phone: string | null; email: string | null; document: string | null }
  address: string | null
  items: ExternalOrderItem[]
  url: string | null
}

export interface SyncResult {
  created: number
  updated: number
  /** Products the store no longer has (turned off here). */
  missing?: number
  skipped?: number
  /** Stopped at the per-run cap; the next run continues. */
  truncated?: boolean
}

/** Upper bound per run so one big store can't hold the cron. */
export const MAX_PRODUCTS_PER_SYNC = 2000
export const MAX_ORDERS_PER_SYNC = 300
