// «Hora del día» condition of automations: whether now falls inside an
// "HH:mm-HH:mm" window, read on the business's wall clock (workspaces.timezone).
import { zonedNow } from '@/lib/ai/time'

export const DEFAULT_AUTOMATION_TIME_ZONE = 'America/Lima'

const minutesOf = (s: string) => {
  const [h, m] = s.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

/** True when `now` (in `timeZone`) is within "HH:mm-HH:mm"; over-midnight windows like "18:00-09:00" work. */
export function inTimeWindow(operand: string | null | undefined, timeZone: string | null | undefined, now: Date = new Date()): boolean {
  const [from, to] = (operand ?? '').split('-')
  if (!from || !to) return false
  const mins = minutesOf(zonedNow(timeZone || DEFAULT_AUTOMATION_TIME_ZONE, now).time)
  const f = minutesOf(from)
  const t = minutesOf(to)
  return f <= t ? mins >= f && mins < t : mins >= f || mins < t
}
