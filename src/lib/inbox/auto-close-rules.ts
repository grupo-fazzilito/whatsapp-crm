// Auto-close: conversations with no activity for X hours after the business
// spoke last (the customer never answered) are resolved by themselves, with
// the close reason «Sin respuesta del cliente». A chat where the customer
// wrote last is never closed: someone still owes them an answer.
// Kept in workspaces.settings.inbox.auto_close = { hours }. Pure.

export const AUTO_CLOSE_HOURS = [6, 12, 24, 48, 72, 168] as const

/** Hours of inactivity before closing, or null (off). */
export function autoCloseHoursOf(settings: unknown): number | null {
  const inbox = ((settings as Record<string, unknown> | null | undefined)?.inbox ?? {}) as Record<string, unknown>
  const raw = ((inbox.auto_close ?? {}) as Record<string, unknown>).hours
  return cleanAutoCloseHours(raw)
}

export function cleanAutoCloseHours(raw: unknown): number | null {
  return typeof raw === 'number' && (AUTO_CLOSE_HOURS as readonly number[]).includes(raw) ? raw : null
}

const REASON: Record<'es' | 'en', string> = { es: 'Sin respuesta del cliente', en: 'No reply from the customer' }

export function autoCloseReason(locale: string | null | undefined): string {
  return REASON[locale === 'en' ? 'en' : 'es']
}
