// The free plan's monthly period: from one anniversary of the business's
// creation to the next. Pure — safe in tests and on the client.

/** base + k months, keeping base's day (the 31st becomes the last day of a shorter month). */
export function addMonths(base: Date, k: number): Date {
  const first = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + k, 1, base.getUTCHours(), base.getUTCMinutes(), base.getUTCSeconds(), base.getUTCMilliseconds()))
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  first.setUTCDate(Math.min(base.getUTCDate(), last))
  return first
}

/** The current monthly period of a business created at `created`. */
export function freePeriod(created: Date, now = new Date()): { start: Date; end: Date } {
  if (now.getTime() < created.getTime()) return { start: created, end: addMonths(created, 1) }
  let k = (now.getUTCFullYear() - created.getUTCFullYear()) * 12 + (now.getUTCMonth() - created.getUTCMonth())
  while (k > 0 && addMonths(created, k).getTime() > now.getTime()) k--
  while (addMonths(created, k + 1).getTime() <= now.getTime()) k++
  return { start: addMonths(created, k), end: addMonths(created, k + 1) }
}
