// «Programada» (time_based) automations: the schedule the builder stores and
// when the cron runs it. Pure functions — shared by the builder, the API
// validation and the cron.
//
// Stored config (automations.trigger_config):
//   { repeat: 'weekly', time: '09:00', days: [1,2,3,4,5], tag_id?: '<uuid>' }
//   { repeat: 'once',   time: '09:00', date: '2026-12-24', tag_id?: '<uuid>' }
// `days` uses 0 = Sunday … 6 = Saturday; empty or missing = every day.
// Times are wall-clock in the workspace's time zone (workspaces.timezone).
// `tag_id`: the run is repeated for every contact with that tag; without it
// the automation runs once, with no contact (webhooks, deals…).
//
// Older automations stored { schedule: 'HH:mm' } or a 5-field cron
// expression ('30 9 * * 1-5'); normalizeSchedule() reads both.

import { zonedTimeToUtc } from '@/lib/bookings/reminders'
import { addDays, safeTimeZone, weekdayOf, WEEKDAYS, zonedNow } from '@/lib/ai/time'

export const DEFAULT_SCHEDULE_TIME_ZONE = 'America/Lima'

/** The cron runs every 5 minutes; a slot missed by more than this is skipped. */
export const SCHEDULE_GRACE_MINUTES = 30

export type ScheduleRepeat = 'weekly' | 'once'

export interface Schedule {
  repeat: ScheduleRepeat
  /** HH:mm */
  time: string
  /** 0 = Sunday … 6 = Saturday; empty = every day (weekly only). */
  days: number[]
  /** YYYY-MM-DD (once only). */
  date: string | null
}

const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function hhmm(h: number, m: number): string {
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function cleanTime(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const m = TIME_RE.exec(v.trim())
  return m ? hhmm(Number(m[1]), Number(m[2])) : null
}

function cleanDays(v: unknown): number[] {
  if (!Array.isArray(v)) return []
  const out = new Set<number>()
  for (const d of v) {
    const n = typeof d === 'number' ? d : Number(d)
    if (Number.isInteger(n) && n >= 0 && n <= 7) out.add(n % 7)
  }
  return [...out].sort((a, b) => a - b)
}

/** Days field of a cron expression ('*', '1-5', '1,3,5', '0-6/2' not supported). */
function cronDays(field: string): number[] | null {
  if (field === '*' || field === '?') return []
  const out = new Set<number>()
  for (const part of field.split(',')) {
    const range = /^(\d)(?:-(\d))?$/.exec(part)
    if (!range) return null
    const from = Number(range[1])
    const to = range[2] === undefined ? from : Number(range[2])
    if (from > 7 || to > 7 || to < from) return null
    for (let d = from; d <= to; d++) out.add(d % 7)
  }
  return [...out].sort((a, b) => a - b)
}

/** Legacy `schedule` string: 'HH:mm' (every day) or 'm h * * dow'. */
function parseLegacy(raw: string): Schedule | null {
  const s = raw.trim()
  const time = cleanTime(s)
  if (time) return { repeat: 'weekly', time, days: [], date: null }
  const f = s.split(/\s+/)
  if (f.length !== 5) return null
  const [min, hour, dom, mon, dow] = f
  if (!/^\d{1,2}$/.test(min) || !/^\d{1,2}$/.test(hour)) return null
  if (Number(min) > 59 || Number(hour) > 23) return null
  if ((dom !== '*' && dom !== '?') || mon !== '*') return null
  const days = cronDays(dow)
  if (days === null) return null
  return { repeat: 'weekly', time: hhmm(Number(hour), Number(min)), days: days.length === 7 ? [] : days, date: null }
}

/** The schedule of a time_based trigger config (new or legacy shape), or null when unusable. */
export function normalizeSchedule(config: unknown): Schedule | null {
  const cfg = (config && typeof config === 'object' ? config : {}) as Record<string, unknown>
  const time = cleanTime(cfg.time)
  if (time) {
    if (cfg.repeat === 'once') {
      const date = typeof cfg.date === 'string' && DATE_RE.test(cfg.date) ? cfg.date : null
      return date ? { repeat: 'once', time, days: [], date } : null
    }
    const days = cleanDays(cfg.days)
    return { repeat: 'weekly', time, days: days.length === 7 ? [] : days, date: null }
  }
  if (typeof cfg.schedule === 'string' && cfg.schedule.trim()) return parseLegacy(cfg.schedule)
  return null
}

/** Builder form values for any stored config (legacy ones open as their equivalent). */
export function scheduleFormValues(config: unknown): Schedule {
  return normalizeSchedule(config) ?? { repeat: 'weekly', time: '09:00', days: [], date: null }
}

/** Config to store for a schedule (drops the legacy `schedule` string). */
export function scheduleToConfig(s: Schedule, tagId?: string | null): Record<string, unknown> {
  return {
    repeat: s.repeat,
    time: s.time,
    ...(s.repeat === 'once' ? { date: s.date ?? '' } : { days: s.days }),
    ...(tagId ? { tag_id: tagId } : {}),
  }
}

/** Tag whose contacts a scheduled run acts on (null = one run, no contact). */
export function scheduleTagId(config: unknown): string | null {
  const cfg = (config && typeof config === 'object' ? config : {}) as Record<string, unknown>
  return typeof cfg.tag_id === 'string' && cfg.tag_id.trim() ? cfg.tag_id.trim() : null
}

export function scheduleTimeZone(workspaceTz: string | null | undefined): string {
  return safeTimeZone(workspaceTz || DEFAULT_SCHEDULE_TIME_ZONE)
}

export interface DueSlot {
  /** Local 'YYYY-MM-DDTHH:mm' — stored in automations.schedule_last_slot. */
  key: string
  at: Date
}

/**
 * The slot that is due at `now`: the latest scheduled time that has passed
 * less than SCHEDULE_GRACE_MINUTES ago and is not before `notBefore`
 * (the automation's creation, so a new one never fires for a time already
 * gone). Null when nothing is due.
 */
export function dueSlot(schedule: Schedule, now: Date, timeZone: string, notBefore?: Date | null): DueSlot | null {
  const tz = safeTimeZone(timeZone)
  const today = zonedNow(tz, now).date
  // Yesterday too: a 23:55 slot is still due at 00:05.
  const dates = schedule.repeat === 'once' ? (schedule.date ? [schedule.date] : []) : [today, addDays(today, -1)]
  for (const date of dates) {
    if (schedule.repeat === 'weekly' && schedule.days.length) {
      const wd = WEEKDAYS.indexOf(weekdayOf(date))
      if (!schedule.days.includes(wd)) continue
    }
    const at = zonedTimeToUtc(date, schedule.time, tz)
    const age = now.getTime() - at.getTime()
    if (age < 0 || age >= SCHEDULE_GRACE_MINUTES * 60_000) continue
    if (notBefore && at.getTime() < notBefore.getTime()) continue
    return { key: `${date}T${schedule.time}`, at }
  }
  return null
}
