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
}

export const THIRTY_DAYS_MS = 30 * 86_400_000
