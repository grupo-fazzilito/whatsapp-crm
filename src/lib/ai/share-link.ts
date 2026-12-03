// The AI agent shares the online store link, or a product's page, when the
// customer asks ("¿tienen página web?", "pásame el link del producto").
// The model only says what to share (share_link in its output); the system
// builds the URL, so it never invents one, and only for a published store
// and for products the store shows.
import { storePath, storeSettings } from '@/lib/store/settings'

export type ShareLinkRequest = { kind: 'store' } | { kind: 'product'; product_id: string }

/** Gemini responseSchema of share_link. */
export const SHARE_LINK_SCHEMA = {
  type: 'OBJECT',
  description: 'Set ONLY when the customer asks for the website / online store link or the link of a product (see LINKS)',
  properties: {
    kind: { type: 'STRING', enum: ['store', 'product'] },
    product_id: { type: 'STRING', description: 'Product id from the catalog (kind=product)' },
  },
  required: ['kind'],
} as const

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface ShareLinkWorkspace {
  id: string
  slug: string | null
  settings: unknown
  currency: string
}

/** Model output → a valid request, or null. */
export function parseShareLink(raw: unknown): ShareLinkRequest | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.kind === 'store') return { kind: 'store' }
  if (r.kind === 'product' && typeof r.product_id === 'string' && UUID.test(r.product_id.trim())) return { kind: 'product', product_id: r.product_id.trim().toLowerCase() }
  return null
}

/** The published store's URL, or null (store off or no address). */
export function publishedStoreUrl(ws: ShareLinkWorkspace, site: string): string | null {
  const settings = (ws.settings && typeof ws.settings === 'object' ? ws.settings : {}) as Record<string, unknown>
  if (!ws.slug || !storeSettings(settings.store).enabled) return null
  return site.replace(/\/+$/, '') + storePath(ws.slug)
}

export type ProductInStore = (ws: ShareLinkWorkspace, productId: string) => Promise<{ name: string } | null>

/**
 * URL to share, or null when the store isn't published. A product the
 * store doesn't show (inactive, no price, another currency…) gets the
 * store link instead. `inStore` checks the product as the store page does.
 */
export async function resolveShareLink(
  ws: ShareLinkWorkspace,
  req: ShareLinkRequest,
  site: string,
  inStore: ProductInStore,
): Promise<{ url: string; name: string | null } | null> {
  const store = publishedStoreUrl(ws, site)
  if (!store) return null
  if (req.kind === 'store') return { url: store, name: null }
  const product = await inStore(ws, req.product_id).catch(() => null)
  // A product the store doesn't show: the store link is the closest thing.
  return product ? { url: `${store}/producto/${req.product_id}`, name: product.name } : { url: store, name: null }
}

/** Adds the link on its own line, unless the reply already has it. */
export function appendLink(reply: string, url: string): string {
  const text = reply.trim()
  if (text.includes(url)) return text
  return text ? `${text}\n${url}` : url
}

/** LINKS section of the prompt; empty when the store isn't published. */
export function shareLinkPrompt(ws: ShareLinkWorkspace, site: string, products: boolean): string {
  if (!publishedStoreUrl(ws, site)) return ''
  return [
    'LINKS (online store):',
    '- When the customer asks for your website, web page, online store or a link to buy, set share_link={kind:"store"}.',
    products
      ? '- When they ask for the link (or page) of a specific product, set share_link={kind:"product", product_id:"<id from the catalog or search results>"}. If you do not know which product, ask first.'
      : '',
    '- The system adds the link at the end of your reply: never write a URL yourself, just introduce it in one short line (e.g. "Aquí tienes el enlace 👇").',
  ]
    .filter(Boolean)
    .join('\n')
}
