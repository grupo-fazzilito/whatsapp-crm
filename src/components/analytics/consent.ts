// Cookie consent for the analytics tools (GA4, Microsoft Clarity). Nothing
// that sets analytics cookies is loaded until the visitor presses «Aceptar»;
// «Rechazar», or no answer yet, loads nothing. The answer lives in
// localStorage (same origin as the app, so the in-app purchase event sees it).
// Pure and DOM-injectable so the rule is tested without a browser.

export const CONSENT_KEY = 'wa_cookie_consent'
/** Bump to ask everyone again (e.g. a new analytics tool). */
export const CONSENT_VERSION = 1
/** Fired on window when the answer changes, and to reopen the banner. */
export const CONSENT_EVENT = 'wa:cookie-consent'
export const OPEN_SETTINGS_EVENT = 'wa:cookie-settings'

export type Consent = 'granted' | 'denied'

interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** The visitor's answer for the current version, or null when not asked (or asked for an older version). */
export function readConsent(storage: StorageLike | null | undefined): Consent | null {
  try {
    const raw = storage?.getItem(CONSENT_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as { v?: unknown; analytics?: unknown }
    if (v.v !== CONSENT_VERSION || typeof v.analytics !== 'boolean') return null
    return v.analytics ? 'granted' : 'denied'
  } catch {
    return null
  }
}

export function writeConsent(storage: StorageLike, consent: Consent, now = new Date()): void {
  storage.setItem(CONSENT_KEY, JSON.stringify({ v: CONSENT_VERSION, analytics: consent === 'granted', at: now.toISOString() }))
}

/** Cookies GA4 and Clarity set (_ga, _ga_XXXX, _gid, _gat; _clck, _clsk, CLID, MUID…). */
export const ANALYTICS_COOKIE = /^(_ga|_ga_.+|_gid|_gat.*|_clck|_clsk|CLID|ANONCHK|MR|MUID|SM)$/

/**
 * After «Rechazar»: deletes the analytics cookies already set, on this host
 * and its parent domains (GA writes them on the registrable domain).
 */
export function clearAnalyticsCookies(doc: { cookie: string }, hostname: string): string[] {
  const names = doc.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => ANALYTICS_COOKIE.test(n))
  const parts = hostname.split('.')
  const domains = [''].concat(parts.map((_, i) => parts.slice(i).join('.')).filter((d) => d.includes('.')).map((d) => `; domain=.${d}`))
  for (const name of names) for (const domain of domains) doc.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`
  return names
}
