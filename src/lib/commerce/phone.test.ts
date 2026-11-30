import { describe, expect, it } from 'vitest'
import { storePhone } from './phone'

describe('storePhone', () => {
  it('adds the country code to local numbers', () => {
    expect(storePhone('987 654 321', 'PE')).toBe('+51987654321')
    expect(storePhone('0987654321', 'PE')).toBe('+51987654321')
    expect(storePhone('+51 987-654-321', 'PE')).toBe('+51987654321')
    expect(storePhone('0058 412 1234567', 'PE')).toBe('+584121234567')
    expect(storePhone('4121234567', 'VE')).toBe('+584121234567')
  })
  it('drops junk', () => {
    expect(storePhone('', 'PE')).toBeNull()
    expect(storePhone('123', 'PE')).toBeNull()
    expect(storePhone(null, 'PE')).toBeNull()
  })
})
