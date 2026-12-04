// Close reasons: the business's list of why conversations get resolved,
// kept in workspaces.settings.inbox.close_reasons. Until the business edits
// it, a default list in its language applies. Pure (client and server).

export const MAX_REASONS = 20
export const MAX_REASON_LENGTH = 60

const DEFAULTS: Record<'es' | 'en', string[]> = {
  es: ['Venta cerrada', 'Consulta resuelta', 'Cita agendada', 'Sin respuesta del cliente', 'No le interesa', 'Spam o equivocado'],
  en: ['Sale closed', 'Question answered', 'Appointment booked', 'No reply from the customer', 'Not interested', 'Spam or wrong number'],
}

export function defaultCloseReasons(locale: string | null | undefined): string[] {
  return [...DEFAULTS[locale === 'en' ? 'en' : 'es']]
}

/** Trimmed, deduped (case-insensitive), capped. Non-strings dropped. */
export function cleanCloseReasons(list: unknown): string[] {
  if (!Array.isArray(list)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const v of list) {
    if (typeof v !== 'string') continue
    const r = v.replace(/\s+/g, ' ').trim().slice(0, MAX_REASON_LENGTH)
    const key = r.toLocaleLowerCase()
    if (!r || seen.has(key)) continue
    seen.add(key)
    out.push(r)
    if (out.length >= MAX_REASONS) break
  }
  return out
}

/** The business's list (its own once edited, an empty list included), else the defaults. */
export function closeReasonsOf(settings: unknown, locale: string | null | undefined): string[] {
  const inbox = ((settings as Record<string, unknown> | null | undefined)?.inbox ?? {}) as Record<string, unknown>
  return Array.isArray(inbox.close_reasons) ? cleanCloseReasons(inbox.close_reasons) : defaultCloseReasons(locale)
}

/** A reason sent with a resolve: trimmed and capped, or null. */
export function cleanReason(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const r = v.replace(/\s+/g, ' ').trim().slice(0, MAX_REASON_LENGTH)
  return r || null
}
