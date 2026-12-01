// Where "Suscribirme" leads. Pure.

/** Billing with the card window opening by itself. */
export const SUBSCRIBE_PATH = '/settings?tab=invoicing&subscribe=1'

/** A same-site path to go to after signing in, or null. */
export function safeNext(next: string | null | undefined): string | null {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') && next.length <= 500 ? next : null
}

export const withNext = (path: string, next: string) => `${path}?next=${encodeURIComponent(next)}`
