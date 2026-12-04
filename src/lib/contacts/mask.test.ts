import { describe, expect, it } from 'vitest'
import { maskDeep, maskEmail, maskPhone } from './mask'

describe('contact data mask', () => {
  it('masks phones and emails', () => {
    expect(maskPhone('+51912345678')).toBe('+51 9•• ••• 678')
    expect(maskPhone('912345678')).toBe('9•• ••• 678')
    expect(maskEmail('ana.perez@gmail.com')).toBe('a•••@gmail.com')
    expect(maskPhone(null)).toBeNull()
  })

  it('masks nested contacts and identities, keeps dates and other rows', () => {
    const at = new Date('2026-12-01')
    const out = maskDeep(
      [{ id: 'c1', created_at: at, contacts: { name: 'Ana', phone: '+51912345678', email: 'ana@x.pe', contact_identities: [{ external_id: '51912345678' }] }, users: { email: 'agent@biz.pe' } }],
      'conversations',
    ) as Record<string, unknown>[]
    const c = out[0].contacts as Record<string, unknown>
    expect(c.phone).toBe('+51 9•• ••• 678')
    expect(c.email).toBe('a•••@x.pe')
    expect((c.contact_identities as Record<string, string>[])[0].external_id).toContain('•')
    expect(out[0].created_at).toBe(at)
    expect((out[0].users as Record<string, unknown>).email).toBe('agent@biz.pe')
  })
})
