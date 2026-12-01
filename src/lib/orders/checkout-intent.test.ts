import { describe, expect, it } from 'vitest'
import { isOtherRequest } from './checkout-intent'

describe('isOtherRequest', () => {
  it('keeps real addresses and names', () => {
    for (const a of ['Av. Larco 123, Miraflores', 'Jr. Cusco 456 dpto 302 — frente al parque', 'Calle Los Pinos 12, Surco', 'Mz B Lt 4 Urb. Santa Rosa']) expect(isOtherRequest(a, 'address')).toBe(false)
    for (const n of ['Ana Torres', 'José Pérez', 'María']) expect(isOtherRequest(n, 'name')).toBe(false)
  })
  it('sends requests to the agent', () => {
    for (const r of [
      'espera, quiero agregar otra polera',
      'agrégame 2 poleras más',
      'cambia la talla a M',
      'quita el gorro',
      'mejor otro color',
      '¿tienen en azul?',
      'cuánto cuesta el envío?',
      'cancela todo',
      'sí',
      'ok',
      'add another one',
    ])
      expect(isOtherRequest(r, 'address')).toBe(true)
    expect(isOtherRequest('quiero otro producto', 'name')).toBe(true)
  })
  it('a product word next to a street number is still an address', () => {
    expect(isOtherRequest('Calle 5 123, frente a otra farmacia', 'address')).toBe(false)
  })
})
