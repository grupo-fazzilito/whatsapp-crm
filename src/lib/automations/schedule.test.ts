import { describe, expect, it } from 'vitest'
import { dueSlot, normalizeSchedule, scheduleFormValues, scheduleTagId, scheduleToConfig, scheduleTimeZone } from './schedule'

const LIMA = 'America/Lima' // UTC-5, no DST

describe('normalizeSchedule', () => {
  it('reads the new weekly and once shapes', () => {
    expect(normalizeSchedule({ repeat: 'weekly', time: '9:05', days: [5, 1, 1, 7] })).toEqual({ repeat: 'weekly', time: '09:05', days: [0, 1, 5], date: null })
    expect(normalizeSchedule({ repeat: 'weekly', time: '18:00', days: [0, 1, 2, 3, 4, 5, 6] })?.days).toEqual([])
    expect(normalizeSchedule({ repeat: 'once', time: '10:30', date: '2026-12-24' })).toEqual({ repeat: 'once', time: '10:30', days: [], date: '2026-12-24' })
  })

  it('rejects incomplete configs', () => {
    expect(normalizeSchedule({})).toBeNull()
    expect(normalizeSchedule({ repeat: 'once', time: '10:30' })).toBeNull()
    expect(normalizeSchedule({ repeat: 'weekly', time: '25:00' })).toBeNull()
    expect(normalizeSchedule(null)).toBeNull()
  })

  it('reads legacy HH:mm and simple cron expressions', () => {
    expect(normalizeSchedule({ schedule: '08:15' })).toEqual({ repeat: 'weekly', time: '08:15', days: [], date: null })
    expect(normalizeSchedule({ schedule: '30 9 * * 1-5' })).toEqual({ repeat: 'weekly', time: '09:30', days: [1, 2, 3, 4, 5], date: null })
    expect(normalizeSchedule({ schedule: '0 18 * * 0,6' })?.days).toEqual([0, 6])
    expect(normalizeSchedule({ schedule: '0 7 * * *' })?.days).toEqual([])
    expect(normalizeSchedule({ schedule: '*/5 * * * *' })).toBeNull()
    expect(normalizeSchedule({ schedule: '0 9 1 * *' })).toBeNull()
  })

  it('round-trips through the builder form', () => {
    const legacy = { schedule: '30 9 * * 1-5' }
    const form = scheduleFormValues(legacy)
    expect(scheduleToConfig(form, 'tag-1')).toEqual({ repeat: 'weekly', time: '09:30', days: [1, 2, 3, 4, 5], tag_id: 'tag-1' })
    expect(scheduleToConfig({ repeat: 'once', time: '10:00', days: [], date: '2026-12-24' })).toEqual({ repeat: 'once', time: '10:00', date: '2026-12-24' })
    expect(scheduleFormValues({ schedule: 'nonsense' })).toEqual({ repeat: 'weekly', time: '09:00', days: [], date: null })
  })

  it('reads the audience tag and the time zone', () => {
    expect(scheduleTagId({ tag_id: ' t1 ' })).toBe('t1')
    expect(scheduleTagId({ tag_id: '' })).toBeNull()
    expect(scheduleTimeZone(null)).toBe(LIMA)
    expect(scheduleTimeZone('Not/AZone')).toBe('UTC')
  })
})

describe('dueSlot', () => {
  // Friday 2026-12-04 09:00 in Lima = 14:00 UTC.
  const at = (iso: string) => new Date(iso)

  it('is due from the scheduled minute until the grace period ends, in the business zone', () => {
    const s = normalizeSchedule({ repeat: 'weekly', time: '09:00' })!
    expect(dueSlot(s, at('2026-12-04T13:59:00Z'), LIMA)).toBeNull()
    expect(dueSlot(s, at('2026-12-04T14:00:00Z'), LIMA)).toEqual({ key: '2026-12-04T09:00', at: at('2026-12-04T14:00:00Z') })
    expect(dueSlot(s, at('2026-12-04T14:25:00Z'), LIMA)?.key).toBe('2026-12-04T09:00')
    expect(dueSlot(s, at('2026-12-04T14:30:00Z'), LIMA)).toBeNull()
    // Same instant, UTC business: 09:00 UTC passed hours ago.
    expect(dueSlot(s, at('2026-12-04T14:05:00Z'), 'UTC')).toBeNull()
  })

  it('only on the chosen weekdays', () => {
    const weekdays = normalizeSchedule({ repeat: 'weekly', time: '09:00', days: [1, 2, 3, 4, 5] })!
    const weekend = normalizeSchedule({ repeat: 'weekly', time: '09:00', days: [0, 6] })!
    expect(dueSlot(weekdays, at('2026-12-04T14:05:00Z'), LIMA)?.key).toBe('2026-12-04T09:00') // Friday
    expect(dueSlot(weekend, at('2026-12-04T14:05:00Z'), LIMA)).toBeNull()
    expect(dueSlot(weekend, at('2026-12-05T14:05:00Z'), LIMA)?.key).toBe('2026-12-05T09:00') // Saturday
  })

  it('keeps a late-night slot due after midnight', () => {
    const s = normalizeSchedule({ repeat: 'weekly', time: '23:55', days: [5] })!
    // Saturday 00:05 in Lima: Friday's 23:55 slot is still due.
    expect(dueSlot(s, at('2026-12-05T05:05:00Z'), LIMA)?.key).toBe('2026-12-04T23:55')
  })

  it('runs a one-off date once, and never before the automation existed', () => {
    const s = normalizeSchedule({ repeat: 'once', time: '10:00', date: '2026-12-24' })!
    expect(dueSlot(s, at('2026-12-24T15:02:00Z'), LIMA)?.key).toBe('2026-12-24T10:00')
    expect(dueSlot(s, at('2026-12-25T15:02:00Z'), LIMA)).toBeNull()
    expect(dueSlot(s, at('2026-12-24T15:02:00Z'), LIMA, at('2026-12-24T15:01:00Z'))).toBeNull()
  })
})
