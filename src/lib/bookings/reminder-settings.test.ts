import { describe, expect, it } from 'vitest'
import { REMINDER_OFFSETS, fillReminderText, parseReminderReply, parseReminderSettings, reminderOffsetLabel, reminderReplyId, reminderSettings } from './reminder-settings'

describe('reminder settings', () => {
  it('reads the list, ignoring junk, the earliest first', () => {
    expect(reminderSettings(null)).toEqual({ list: [{ minutes: 1440 }, { minutes: 240 }, { minutes: 120 }] })
    expect(
      reminderSettings({ booking_reminders: { list: [{ minutes: 90, text: '  Hola {nombre}  ' }, { minutes: 2880 }, { minutes: 90 }, { minutes: 45 }, { minutes: 3000 }, null, { minutes: 30, text: '' }] } }),
    ).toEqual({ list: [{ minutes: 2880 }, { minutes: 90, text: 'Hola {nombre}' }, { minutes: 30 }] })
    expect(reminderSettings({ booking_reminders: { list: [] } })).toEqual({ list: [] })
  })

  it('reads the old { off, texts } settings as the 24h/4h/2h reminders', () => {
    expect(reminderSettings({ booking_reminders: { off: ['4h', 'nope'], texts: { '24h': ' Hola ', '2h': '' } } })).toEqual({
      list: [{ minutes: 1440, text: 'Hola' }, { minutes: 120 }],
    })
  })

  it('rejects bad lists', () => {
    expect(() => parseReminderSettings({ list: [{ minutes: 60, text: 'x'.repeat(901) }] })).toThrow()
    expect(() => parseReminderSettings({ list: [{ minutes: 45 }] })).toThrow()
    expect(() => parseReminderSettings({ list: [{ minutes: 3000 }] })).toThrow()
    expect(() => parseReminderSettings({ list: [{ minutes: 60 }, { minutes: 60 }] })).toThrow()
    expect(() => parseReminderSettings({ list: REMINDER_OFFSETS.slice(0, 11).map((minutes) => ({ minutes })) })).toThrow()
    expect(() => parseReminderSettings('nope')).toThrow()
    expect(parseReminderSettings({ list: [{ minutes: 30 }, { minutes: 2880 }] })).toEqual({ list: [{ minutes: 2880 }, { minutes: 30 }] })
  })

  it('offers every half hour up to 48 hours and names them', () => {
    expect(REMINDER_OFFSETS[0]).toBe(30)
    expect(REMINDER_OFFSETS.at(-1)).toBe(2880)
    expect(REMINDER_OFFSETS).toHaveLength(96)
    expect(reminderOffsetLabel(30, 'es')).toBe('30 minutos')
    expect(reminderOffsetLabel(60, 'es')).toBe('1 hora')
    expect(reminderOffsetLabel(90, 'es')).toBe('1 hora y 30 minutos')
    expect(reminderOffsetLabel(2880, 'es')).toBe('48 horas')
    expect(reminderOffsetLabel(150, 'en')).toBe('2 hours 30 minutes')
  })

  it('fills placeholders and tidies empty ones', () => {
    const values = { nombre: 'Ana', cita: 'turno', servicio: '', profesional: 'Mario', fecha: 'sábado 24 de octubre', hora: '10:00', negocio: 'Barbería' }
    expect(fillReminderText('Hola {nombre}, tu {cita} es el {fecha} a las {hora} con {profesional} {servicio}. {otro}', values)).toBe(
      'Hola Ana, tu turno es el sábado 24 de octubre a las 10:00 con Mario. {otro}',
    )
  })

  it('round-trips button ids', () => {
    const id = '11111111-2222-3333-4444-555555555555'
    expect(parseReminderReply(reminderReplyId('confirm', id))).toEqual({ action: 'confirm', bookingId: id })
    expect(parseReminderReply('rem:delete:' + id)).toBeNull()
    expect(parseReminderReply('bk:day:2026-10-24')).toBeNull()
  })
})
