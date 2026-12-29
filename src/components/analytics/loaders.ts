import { readConsent } from './consent'

// Loads GA4 and Microsoft Clarity only when the visitor accepted analytics
// cookies. Scripts are added with document.createElement from our own
// (nonced) bundle, which the CSP's 'strict-dynamic' allows.

type Gtag = (...args: unknown[]) => void
export interface AnalyticsWindow {
  gtag?: Gtag
  dataLayer?: unknown[]
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] }
  localStorage?: { getItem(k: string): string | null; setItem(k: string, v: string): void }
}
export interface AnalyticsDocument {
  createElement(tag: 'script'): { async: boolean; src: string; id: string }
  getElementById(id: string): unknown
  head: { appendChild(el: unknown): unknown }
}

export const GA_SCRIPT_ID = 'wa-ga4'
export const CLARITY_SCRIPT_ID = 'wa-clarity'

function addScript(doc: AnalyticsDocument, id: string, src: string): boolean {
  if (doc.getElementById(id)) return false
  const s = doc.createElement('script')
  s.async = true
  s.src = src
  s.id = id
  doc.head.appendChild(s)
  return true
}

/** gtag + gtag.js, once. `pageView: false` inside the app (only events there). Returns gtag, or null without consent. */
export function loadGa(win: AnalyticsWindow, doc: AnalyticsDocument, gaId: string, pageView: boolean): Gtag | null {
  if (!gaId || readConsent(win.localStorage) !== 'granted') return null
  if (typeof win.gtag !== 'function') {
    win.dataLayer = win.dataLayer || []
    win.gtag = function () {
      // gtag.js expects the `arguments` object itself.
      // eslint-disable-next-line prefer-rest-params
      win.dataLayer!.push(arguments)
    }
    win.gtag('js', new Date())
    win.gtag('config', gaId, { send_page_view: pageView })
  }
  addScript(doc, GA_SCRIPT_ID, `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`)
  return win.gtag
}

/** Microsoft Clarity's tag (its official snippet, without inline code), once; nothing without consent. */
export function loadClarity(win: AnalyticsWindow, doc: AnalyticsDocument, clarityId: string): boolean {
  if (!clarityId || readConsent(win.localStorage) !== 'granted') return false
  if (typeof win.clarity !== 'function') {
    const q: unknown[] = []
    const clarity = Object.assign((...args: unknown[]) => { q.push(args) }, { q })
    win.clarity = clarity
  }
  return addScript(doc, CLARITY_SCRIPT_ID, `https://www.clarity.ms/tag/${encodeURIComponent(clarityId)}`)
}
