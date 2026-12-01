// What the admin panel shows of each business's plan. Pure: also used on the client.

/** Lima has no daylight saving time: always UTC-5. */
const LIMA_OFFSET_MS = -5 * 3_600_000
const DAY_MS = 86_400_000

export type PlanState = 'subscribed' | 'canceling' | 'past_due' | 'free'

export interface PlanRow {
  status: string
  cancel_at_period_end: boolean
}

/** Free = never subscribed, or the plan ended. */
export function planState(row: PlanRow | null | undefined): PlanState {
  if (!row || row.status === 'canceled' || !['active', 'trialing', 'past_due'].includes(row.status)) return 'free'
  if (row.status === 'past_due') return 'past_due'
  return row.cancel_at_period_end ? 'canceling' : 'subscribed'
}

/** 'YYYY-MM-DD' of a moment in Lima. */
export function limaDay(d: Date | string): string {
  return new Date(new Date(d).getTime() + LIMA_OFFSET_MS).toISOString().slice(0, 10)
}

/** 'YYYY-MM' of a moment in Lima. */
export function limaMonth(d: Date | string): string {
  return limaDay(d).slice(0, 7)
}

/** The Lima month after 'YYYY-MM'. */
export function nextMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
}

export type RenewalWindow = 'overdue' | 'today' | 'tomorrow' | 'week' | 'month' | 'next_month' | 'later'

/**
 * When a renewal falls, counted in Lima days: today, tomorrow, within 7
 * days, the rest of this month, next month or later. A date already past
 * (the charge is pending or retrying) is 'overdue'.
 */
export function renewalWindow(date: Date | string, now = new Date()): RenewalWindow {
  const day = limaDay(date)
  const today = limaDay(now)
  if (day < today) return 'overdue'
  if (day === today) return 'today'
  if (day === limaDay(new Date(now.getTime() + DAY_MS))) return 'tomorrow'
  if (day <= limaDay(new Date(now.getTime() + 7 * DAY_MS))) return 'week'
  if (day.slice(0, 7) === today.slice(0, 7)) return 'month'
  if (day.slice(0, 7) === nextMonth(today.slice(0, 7))) return 'next_month'
  return 'later'
}

/** Renewals due within a range of windows ("this month" includes today, tomorrow and the week). */
export function dueWithin(date: Date | string, range: 'today' | 'tomorrow' | 'week' | 'month' | 'next_month', now = new Date()): boolean {
  const w = renewalWindow(date, now)
  const day = limaDay(date)
  switch (range) {
    case 'today':
      return w === 'today'
    case 'tomorrow':
      return w === 'tomorrow'
    case 'week':
      return w === 'today' || w === 'tomorrow' || w === 'week'
    case 'month':
      return w !== 'overdue' && day.slice(0, 7) === limaMonth(now)
    case 'next_month':
      return day.slice(0, 7) === nextMonth(limaMonth(now))
  }
}
