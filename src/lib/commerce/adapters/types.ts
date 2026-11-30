import type { ExternalOrder, ExternalOrderStatus, ExternalProduct } from '../types'

/** What every online-store connector implements. */
export interface StoreAdapter {
  /** Checks the credentials; returns the store's name when it can. */
  test(): Promise<{ name: string | null }>
  /** All products, a page at a time. */
  products(): AsyncGenerator<ExternalProduct[]>
  /**
   * Orders created or changed since `since` (or the last 30 days), oldest
   * first. `known` tells which ones are already imported with that status,
   * so connectors that need one call per order can skip them.
   */
  ordersSince(since: Date | null, max: number, known?: (externalId: string, status: ExternalOrderStatus) => boolean): Promise<ExternalOrder[]>
  /** Creates a Whasalia order in the store (stores that support it). */
  pushOrder?(order: OutgoingOrder): Promise<{ externalId: string; reference: string; url: string | null }>
}

/** A Whasalia order on its way to the store. */
export interface OutgoingOrder {
  number: number
  paid: boolean
  currency: string
  customer: { name: string | null; phone: string | null; email: string | null }
  address: string | null
  notes: string | null
  items: { name: string; variantName: string | null; sku: string | null; quantity: number; unitPrice: number; storeProductId: string | null }[]
  delivery: number
  fees: number
  discount: number
}

export const THIRTY_DAYS_MS = 30 * 86_400_000
