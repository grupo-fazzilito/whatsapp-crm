import { describe, expect, it } from 'vitest'
import { decideReminder, hoursUntilBooking, selectDueReminders, zonedTimeToUtc, type ReminderCandidate } from './reminders'

const DEFAULTS = [1440, 240, 120]

describe('decideReminder', () => {
  it('sends the closest reminder whose time has come', () => {
    expect(decideReminder(100, DEFAULTS, null)).toBe(120)
    expect(decideReminder(3 * 60, DEFAULTS, null)).toBe(240)
    expect(decideReminder(12 * 60, DEFAULTS, null)).toBe(1440)
  })

  it('sends nothing when already sent, too far away or in the past', () => {
    expect(decideReminder(100, DEFAULTS, 120)).toBeNull()
    expect(decideReminder(30 * 60, DEFAULTS, null)).toBeNull()
    expect(decideReminder(-1, DEFAULTS, null)).toBeNull()
    expect(decideReminder(0, DEFAULTS, null)).toBeNull()
  })

  it('moves on to the next reminder once the earlier one went out', () => {
    expect(decideReminder(3 * 60, DEFAULTS, 1440)).toBe(240)
    expect(decideReminder(10 * 60, DEFAULTS, 1440)).toBeNull()
  })

  it('works with any half-hour offset up to 48 hours', () => {
    const list = [2880, 90, 30]
    expect(decideReminder(47 * 60, list, null)).toBe(2880)
    expect(decideReminder(85, list, 2880)).toBe(90)
    expect(decideReminder(25, list, 90)).toBe(30)
    expect(decideReminder(25, list, 30)).toBeNull()
    expect(decideReminder(25, [], null)).toBeNull()
  })
})

describe('time zones', () => {
  it('converts local wall time to UTC', () => {
    // Mexico City is UTC-6 all year (no DST since 2022).
    expect(zonedTimeToUtc('2026-10-06', '11:00', 'America/Mexico_City').toISOString()).toBe('2026-10-06T17:00:00.000Z')
    expect(zonedTimeToUtc('2026-10-06', '11:00', 'Asia/Kolkata').toISOString()).toBe('2026-10-06T05:30:00.000Z')
    // Madrid: CEST (+2) in July, CET (+1) in December.
    expect(zonedTimeToUtc('2026-07-01', '09:00', 'Europe/Madrid').toISOString()).toBe('2026-07-01T07:00:00.000Z')
    expect(zonedTimeToUtc('2026-12-01', '09:00', 'Europe/Madrid').toISOString()).toBe('2026-12-01T08:00:00.000Z')
    expect(zonedTimeToUtc('2026-10-06', '11:00', 'UTC').toISOString()).toBe('2026-10-06T11:00:00.000Z')
  })

  it('handles the DST gap / overlap without throwing', () => {
    // New York springs forward 2026-03-08 02:00 → 03:00.
    expect(zonedTimeToUtc('2026-03-08', '01:30', 'America/New_York').toISOString()).toBe('2026-03-08T06:30:00.000Z')
    expect(zonedTimeToUtc('2026-03-08', '03:30', 'America/New_York').toISOString()).toBe('2026-03-08T07:30:00.000Z')
  })

  it('computes hours until the booking in the business zone, not the server one', () => {
    const now = new Date('2026-10-06T15:00:00Z')
    expect(hoursUntilBooking('2026-10-06', '11:00', 'America/Mexico_City', now)).toBe(2)
    // Same wall clock in UTC would already be in the past.
    expect(hoursUntilBooking('2026-10-06', '11:00', 'UTC', now)).toBe(-4)
  })
})

describe('selectDueReminders', () => {
  const now = new Date('2026-10-06T15:00:00Z') // 09:00 in Mexico City
  const row = (id: string, date: string, time: string, extra: Partial<ReminderCandidate> = {}): ReminderCandidate => ({
    id,
    booking_date: date,
    booking_time: time,
    status: 'confirmed',
    timeZone: 'America/Mexico_City',
    offsets: DEFAULTS,
    reminder_sent_minutes: null,
    ...extra,
  })

  it('picks the right bookings for a non-UTC workspace', () => {
    const due = selectDueReminders(
      [
        row('in-2h', '2026-10-06', '11:00'), // 2h → 2h reminder
        row('in-4h', '2026-10-06', '13:00'), // 4h → 4h reminder
        row('tomorrow-morning', '2026-10-07', '08:00'), // 23h → 24h reminder
        row('in-2-days', '2026-10-08', '10:00'), // 49h → nothing yet
        row('custom-48h', '2026-10-08', '08:00', { offsets: [2880] }), // 47h → its 48h reminder
        row('past', '2026-10-06', '08:30'), // already started
        row('cancelled', '2026-10-06', '11:00', { status: 'cancelled' }),
        row('already-reminded', '2026-10-06', '11:00', { reminder_sent_minutes: 120 }),
        row('pending', '2026-10-06', '12:00', { status: 'pending' }), // 3h → 4h reminder
      ],
      now,
    )
    expect(due.map((d) => [d.booking.id, d.minutes])).toEqual([
      ['in-2h', 120],
      ['in-4h', 240],
      ['tomorrow-morning', 1440],
      ['custom-48h', 2880],
      ['pending', 240],
    ])
  })

  it('judges each booking in its own workspace zone', () => {
    const due = selectDueReminders(
      [
        row('mx', '2026-10-06', '11:00'), // 17:00Z → 2h away
        row('utc', '2026-10-06', '11:00', { timeZone: 'UTC' }), // 11:00Z → past
        row('madrid', '2026-10-06', '19:00', { timeZone: 'Europe/Madrid' }), // 17:00Z → 2h away
        row('bad-zone', '2026-10-06', '16:30', { timeZone: 'Not/AZone' }), // falls back to UTC → 1.5h
      ],
      now,
    )
    expect(due.map((d) => d.booking.id)).toEqual(['mx', 'madrid', 'bad-zone'])
  })
})
