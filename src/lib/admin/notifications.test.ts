import { describe, expect, it } from 'vitest'
import { disabledTypes, notificationLink, notificationVars } from './notifications'

describe('admin notifications', () => {
  it('reads the disabled types, defaulting to tokens.low', () => {
    expect(disabledTypes(null)).toEqual(['tokens.low'])
    expect(disabledTypes({ disabled: ['tokens.depleted', 'nope'] })).toEqual(['tokens.depleted'])
    expect(disabledTypes({ disabled: [] })).toEqual([])
  })

  it('links each type to its admin page', () => {
    expect(notificationLink('ticket.replied')).toBe('/admin-panel/support')
    expect(notificationLink('complaint.created')).toBe('/admin-panel/complaints')
    expect(notificationLink('tokens.depleted')).toBe('/admin-panel/billing')
    expect(notificationLink('payment.failed')).toBe('/admin-panel/subscriptions')
    expect(notificationLink('workspace.created')).toBe('/admin-panel/clients')
  })

  it('builds the text values from the event data', () => {
    expect(notificationVars('tokens.depleted', { balance: 0 }, 'Ana')).toMatchObject({ business: 'Ana', balance: '0' })
    expect(notificationVars('payment.paid', { payment: { amount: 39.9, currency: 'PEN', workspace_name: 'Ana' } }, null)).toMatchObject({ business: 'Ana', amount: 'S/ 39.90' })
    expect(notificationVars('payment.failed', { payment: { amount: 39.9, error: 'Fondos insuficientes' } }, 'Ana')).toMatchObject({ amount: 'S/ 39.90', error: ' · Fondos insuficientes' })
    expect(notificationVars('ticket.created', { ticket: { number: 7, subject: 'Ayuda' } }, 'Panadería')).toMatchObject({ business: 'Panadería', number: '7', subject: 'Ayuda' })
    expect(notificationVars('user.signed_up', { user: { email: 'a@b.com', name: '' } }, null)).toMatchObject({ name: 'a@b.com', email: 'a@b.com', business: '—' })
  })
})

describe('emailSettings', () => {
  it('on by default, to the company address; a bad address falls back', async () => {
    const { emailSettings } = await import('./notifications')
    expect(emailSettings(null, 'support@whasalia.com')).toEqual({ email: true, emailTo: 'support@whasalia.com' })
    expect(emailSettings({ email: false, email_to: ' a@b.pe ' }, 's@w.com')).toEqual({ email: false, emailTo: 'a@b.pe' })
    expect(emailSettings({ email_to: 'no-es-correo' }, 's@w.com').emailTo).toBe('s@w.com')
  })
})
