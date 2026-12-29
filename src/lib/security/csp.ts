/**
 * Content-Security-Policy, enforced. Built per request by the proxy
 * (src/proxy.ts) with a fresh nonce, following Next.js' nonce guide:
 * Next reads the nonce from the request's CSP header and puts it on its own
 * scripts; the root layout puts it on the theme boot script.
 *
 * Scripts: 'nonce-…' + 'strict-dynamic'. Every script must carry the nonce
 * or be added (document.createElement) by a script that does — that is how
 * Culqi Checkout/3DS, gtag.js, the Facebook SDK and /widget.js load. The
 * host list is only a fallback for browsers without 'strict-dynamic'.
 * No 'unsafe-inline' and no 'unsafe-eval' (the latter only in `next dev`,
 * where React needs it).
 *
 * Styles keep 'unsafe-inline': hundreds of style={…} attributes, Tailwind
 * arbitrary values, framer-motion, sonner and the web-chat widget's <style>
 * element. A nonce in style-src would switch 'unsafe-inline' off, so none.
 */

export const CSP_REPORT_PATH = '/api/csp-report'
export const CSP_REPORT_GROUP = 'csp'

/** Fallback script hosts, ignored by browsers that understand 'strict-dynamic'. */
export const SCRIPT_HOSTS = [
  'https://js.culqi.com',
  'https://checkout.culqi.com',
  'https://3ds.culqi.com',
  'https://www.googletagmanager.com',
  'https://connect.facebook.net',
  'https://www.clarity.ms',
  'https://scripts.clarity.ms',
]

/** Browser → third party requests: Culqi (card → token, 3DS), GA4 hits, Facebook SDK, Microsoft Clarity (only after cookie consent). */
export const CONNECT_HOSTS = [
  'https://*.culqi.com',
  'https://*.google-analytics.com',
  'https://*.analytics.google.com',
  'https://www.googletagmanager.com',
  'https://*.facebook.com',
  'https://*.facebook.net',
  'https://*.clarity.ms',
  'https://c.bing.com',
]

export type CspKind =
  /** Pages rendered by Next (always dynamic: the root layout reads headers()). */
  | 'page'
  /** Plain files from public/ (*.html): no nonce possible, so only same-origin scripts. */
  | 'static'

export interface CspOptions {
  nonce?: string
  dev?: boolean
  kind?: CspKind
}

/** Random, unguessable per request (128 bits, base64). Works in Node and edge runtimes. */
export function generateNonce(): string {
  return btoa(crypto.randomUUID())
}

export function buildCsp({ nonce, dev = false, kind = 'page' }: CspOptions = {}): string {
  if (kind === 'page' && !nonce) throw new Error('buildCsp: a page policy needs a nonce')
  const script =
    kind === 'page'
      ? ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...SCRIPT_HOSTS]
      : ["'self'"]
  if (dev) script.push("'unsafe-eval'")

  const directives: [string, string[]][] = [
    ['default-src', ["'self'"]],
    ['script-src', script],
    // No 'unsafe-inline' for scripts; event-handler attributes stay blocked too.
    ['script-src-attr', ["'none'"]],
    ['style-src', ["'self'", "'unsafe-inline'"]],
    // Catalog/avatars (/api/files), contact avatars and product photos from
    // any https URL (Meta/WhatsApp CDNs included), data:/blob: previews.
    ['img-src', ["'self'", 'data:', 'blob:', 'https:']],
    // Voice notes, videos for Publicaciones, recordings: same sources as images.
    ['media-src', ["'self'", 'data:', 'blob:', 'https:']],
    ['font-src', ["'self'", 'data:']],
    // Same-origin API and realtime (SSE /api/realtime, web-chat stream).
    ['connect-src', ["'self'", ...CONNECT_HOSTS, ...(dev ? ['ws:', 'wss:'] : [])]],
    // Culqi Checkout and Culqi 3DS open frames; the 3DS challenge comes from
    // the card's bank (any https domain, can't be listed), plus Facebook
    // login/Embedded Signup and the OpenStreetMap embed on property pages.
    ['frame-src', ["'self'", 'https:']],
    ['worker-src', ["'self'", 'blob:']],
    ['manifest-src', ["'self'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    // 3DS posts the card holder's browser to the bank (ACS) with a form.
    ['form-action', ["'self'", 'https:']],
    // Nothing of ours may be framed (X-Frame-Options: DENY says the same).
    ['frame-ancestors', ["'none'"]],
    ['report-uri', [CSP_REPORT_PATH]],
    ['report-to', [CSP_REPORT_GROUP]],
  ]
  return directives.map(([name, values]) => `${name} ${values.join(' ')}`).join('; ')
}

/** `Reporting-Endpoints` value that the `report-to` directive points at. */
export function reportingEndpoints(): string {
  return `${CSP_REPORT_GROUP}="${CSP_REPORT_PATH}"`
}
