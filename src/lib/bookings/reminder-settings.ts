// Booking reminder settings (workspaces.settings.booking_reminders) and the
// reminder texts. Pure — safe on the client (Automations → Reminders) and in
// the reminders cron.

/** Reminders go from 30 minutes to 48 hours before, in steps of 30 minutes. */
export const REMINDER_STEP = 30
export const REMINDER_MAX_MINUTES = 48 * 60
export const REMINDER_MAX_COUNT = 10
/** Every offset a business can pick (minutes before the booking). */
export const REMINDER_OFFSETS: number[] = Array.from({ length: REMINDER_MAX_MINUTES / REMINDER_STEP }, (_, i) => (i + 1) * REMINDER_STEP)

/** What a business gets before it edits its reminders (and what the old fixed ones were). */
export const DEFAULT_REMINDERS = [1440, 240, 120]
const LEGACY_KINDS: Record<string, number> = { '24h': 1440, '4h': 240, '2h': 120 }

export interface ReminderRule {
  /** Minutes before the booking. */
  minutes: number
  /** Custom text (placeholders below); absent = the default text. */
  text?: string
}

export interface ReminderSettings {
  /** The business's reminders, the earliest first. Empty = no automatic reminders. */
  list: ReminderRule[]
}

/** Placeholders the custom texts may use. */
export const REMINDER_PLACEHOLDERS = ['nombre', 'cita', 'servicio', 'profesional', 'fecha', 'hora', 'negocio'] as const
export type ReminderPlaceholder = (typeof REMINDER_PLACEHOLDERS)[number]

export const REMINDER_TEXT_MAX = 900

export function validOffset(m: unknown): m is number {
  return typeof m === 'number' && Number.isInteger(m) && m >= REMINDER_STEP && m <= REMINDER_MAX_MINUTES && m % REMINDER_STEP === 0
}

function cleanText(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, REMINDER_TEXT_MAX) : undefined
}

function rule(minutes: number, text: unknown): ReminderRule {
  const t = cleanText(text)
  return t ? { minutes, text: t } : { minutes }
}

/** workspaces.settings.booking_reminders → the list (older { off, texts } settings read as the 24h/4h/2h reminders). */
export function reminderSettings(settings: unknown): ReminderSettings {
  const raw = (settings && typeof settings === 'object' ? (settings as Record<string, unknown>).booking_reminders : null) as Record<string, unknown> | null
  if (Array.isArray(raw?.list)) {
    const seen = new Set<number>()
    const list: ReminderRule[] = []
    for (const r of raw.list as unknown[]) {
      const m = (r as Record<string, unknown> | null)?.minutes
      if (!validOffset(m) || seen.has(m) || list.length >= REMINDER_MAX_COUNT) continue
      seen.add(m)
      list.push(rule(m, (r as Record<string, unknown>).text))
    }
    return { list: list.sort((a, b) => b.minutes - a.minutes) }
  }
  const off = Array.isArray(raw?.off) ? (raw!.off as unknown[]) : []
  const texts = raw?.texts && typeof raw.texts === 'object' ? (raw.texts as Record<string, unknown>) : {}
  return {
    list: Object.entries(LEGACY_KINDS)
      .filter(([k]) => !off.includes(k))
      .map(([k, m]) => rule(m, texts[k])),
  }
}

/** Validates the list from the Reminders screen; throws on bad input. */
export function parseReminderSettings(input: unknown): ReminderSettings {
  if (!input || typeof input !== 'object' || !Array.isArray((input as Record<string, unknown>).list)) throw new Error('booking_reminders.list must be a list')
  const list = (input as { list: unknown[] }).list
  if (list.length > REMINDER_MAX_COUNT) throw new Error(`At most ${REMINDER_MAX_COUNT} reminders`)
  const seen = new Set<number>()
  for (const r of list) {
    const m = (r as Record<string, unknown> | null)?.minutes
    if (!validOffset(m)) throw new Error('Each reminder goes from 30 minutes to 48 hours before, in steps of 30 minutes')
    if (seen.has(m)) throw new Error('Two reminders have the same time')
    seen.add(m)
    const text = (r as Record<string, unknown>).text
    if (typeof text === 'string' && text.trim().length > REMINDER_TEXT_MAX) throw new Error('A reminder text is too long')
  }
  return reminderSettings({ booking_reminders: input })
}

/** "2 horas", "1 hora y 30 minutos", "30 minutos" / "2 hours", "1 hour 30 minutes". */
export function reminderOffsetLabel(minutes: number, lang: 'es' | 'en'): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const hours = h ? (lang === 'es' ? `${h} ${h === 1 ? 'hora' : 'horas'}` : `${h} ${h === 1 ? 'hour' : 'hours'}`) : ''
  const mins = m ? (lang === 'es' ? `${m} minutos` : `${m} minutes`) : ''
  if (hours && mins) return lang === 'es' ? `${hours} y ${mins}` : `${hours} ${mins}`
  return hours || mins
}

/** From 12 hours before, the default text names the date; closer ones say "in X". */
export function isLongReminder(minutes: number): boolean {
  return minutes >= 12 * 60
}

/** Fills {nombre} {cita}… in a custom text; unknown braces are left as typed. */
export function fillReminderText(text: string, values: Record<ReminderPlaceholder, string>): string {
  return text
    .replace(/\{(\w+)\}/g, (m, k: string) => ((REMINDER_PLACEHOLDERS as readonly string[]).includes(k) ? values[k as ReminderPlaceholder] : m))
    .replace(/[ \t]+([,.!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

/** Reply ids of the reminder buttons (text and template): rem:<action>:<bookingId>. */
export const REMINDER_PREFIX = 'rem:'
export type ReminderAction = 'confirm' | 'change'

export function reminderReplyId(action: ReminderAction, bookingId: string): string {
  return `${REMINDER_PREFIX}${action}:${bookingId}`
}

export function parseReminderReply(id: string | null | undefined): { action: ReminderAction; bookingId: string } | null {
  if (!id?.startsWith(REMINDER_PREFIX)) return null
  const [, action, bookingId] = id.split(':')
  if ((action !== 'confirm' && action !== 'change') || !/^[0-9a-f-]{36}$/i.test(bookingId ?? '')) return null
  return { action, bookingId }
}
