// What the AI agent hands out when a customer asks for the whole catalog.
// Pure.
import { storePath, storeSettings } from '@/lib/store/settings'
import { catalogFileState } from './pdf/file-state'

export type CatalogShare = { kind: 'store'; url: string } | { kind: 'pdf' } | null

/**
 * A published store → its link (the PDF can be downloaded there).
 * No store → the catalog PDF, when the business turned that on.
 */
export function catalogShare(ws: { id: string; slug: string; settings: unknown }, site: string, hasProducts: boolean): CatalogShare {
  const settings = (ws.settings && typeof ws.settings === 'object' ? ws.settings : {}) as Record<string, unknown>
  if (storeSettings(settings.store).enabled && ws.slug) return { kind: 'store', url: site.replace(/\/+$/, '') + storePath(ws.slug) }
  const file = catalogFileState(settings.catalog_file, ws.id)
  if (!file.agent) return null
  if (file.source === 'upload' && file.upload) return { kind: 'pdf' }
  return hasProducts ? { kind: 'pdf' } : null
}
