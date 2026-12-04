import { describe, expect, it } from 'vitest'
import { signatureName, signText } from './signature'

describe('agent signature', () => {
  it('signs with the first or full name', () => {
    expect(signatureName('  Ana   María Pérez ', 'first_name')).toBe('Ana')
    expect(signatureName('Ana María Pérez', 'full_name')).toBe('Ana María Pérez')
    expect(signatureName('Ana', 'off')).toBeNull()
    expect(signatureName('', 'first_name')).toBeNull()
  })
  it('prefixes once, in bold', () => {
    expect(signText('Hola', 'Ana')).toBe('*Ana:*\nHola')
    expect(signText('*Ana:*\nHola', 'Ana')).toBe('*Ana:*\nHola')
    expect(signText('Hola', null)).toBe('Hola')
  })
})
