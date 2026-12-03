import { describe, expect, it } from 'vitest'
import { encodeQr, qrSvgPath } from './qr'

// Reference matrix from the python `qrcode` package (version 1, level M, mask 0).
const HOLA_M0 = [
  '111111100000101111111', '100000101011001000001', '101110100000001011101', '101110100101101011101', '101110101001101011101',
  '100000100101001000001', '111111101010101111111', '000000000000000000000', '101010100110100010010', '001011011111010100111',
  '011111110111011101011', '011111001001110110010', '000111100101011100000', '000000001100001000111', '111111100000100010111',
  '100000100110001000010', '101110101010101010011', '101110100011010101010', '101110101011011101101', '100000100011110111010',
  '111111101111011100111',
]

describe('encodeQr', () => {
  it('matches a reference encoder', () => {
    const q = encodeQr('hola', { mask: 0 })
    expect(q.version).toBe(1)
    expect(q.modules.map((r) => r.map((v) => (v ? '1' : '0')).join(''))).toEqual(HOLA_M0)
  })

  it('grows the version with the text and picks a mask', () => {
    const q = encodeQr('https://wa.me/51999888777?text=' + 'x'.repeat(120))
    expect(q.version).toBeGreaterThan(5)
    expect(q.size).toBe(q.version * 4 + 17)
    expect(q.mask).toBeGreaterThanOrEqual(0)
    expect(q.mask).toBeLessThan(8)
    expect(() => encodeQr('x'.repeat(3000))).toThrow()
  })

  it('draws an SVG path with a quiet zone', () => {
    const path = qrSvgPath(encodeQr('hola', { mask: 0 }), 4)
    expect(path.startsWith('M4 4h1v1h-1z')).toBe(true)
  })
})
