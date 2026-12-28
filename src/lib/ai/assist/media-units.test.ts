import { describe, expect, it } from 'vitest'
import { audioSeconds, billedMinutes, estimatedAudioSeconds, pdfPages } from './media-units'

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0))
const le64 = (n: number) => { const b = new Array(8).fill(0); let v = n; for (let i = 0; i < 8; i++) { b[i] = v % 256; v = Math.floor(v / 256) } return b }
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]

/** Minimal Ogg Opus: a first page with OpusHead (pre-skip 312) and a last page at `granule`. */
function ogg(granule: number): Uint8Array {
  const head = [...ascii('OggS'), 0, 2, ...le64(0), 0, 0, 0, 0, ...ascii('OpusHead'), 1, 1, 312 & 255, 312 >> 8, 0x80, 0xbb, 0, 0]
  const last = [...ascii('OggS'), 0, 4, ...le64(granule), 0, 0, 0, 0]
  return Uint8Array.from([...head, ...new Array(50).fill(7), ...last])
}

describe('billed minutes', () => {
  it('counts every started minute, at least one', () => {
    expect(billedMinutes(5)).toBe(1)
    expect(billedMinutes(60)).toBe(1)
    expect(billedMinutes(61)).toBe(2)
    expect(billedMinutes(150)).toBe(3)
    expect(billedMinutes(null)).toBe(1)
  })
})

describe('audio length', () => {
  it('reads an Ogg Opus voice note', () => {
    expect(audioSeconds(ogg(48_000 * 90 + 312))).toBeCloseTo(90)
  })
  it('reads an MP4/M4A movie header', () => {
    const mvhd = [...be32(108), ...ascii('mvhd'), 0, 0, 0, 0, ...be32(0), ...be32(0), ...be32(1000), ...be32(125_000)]
    expect(audioSeconds(Uint8Array.from([...be32(20), ...ascii('ftypM4A '), ...new Array(12).fill(0), ...mvhd]))).toBeCloseTo(125)
  })
  it('returns null for an unknown format and estimates from the size', () => {
    expect(audioSeconds(Uint8Array.from([1, 2, 3, 4, 5]))).toBeNull()
    expect(estimatedAudioSeconds(240_000)).toBe(60)
  })
})

describe('pdf pages', () => {
  const pdf = (body: string) => new TextEncoder().encode(`%PDF-1.4\n${body}\n%%EOF`)
  it('counts page objects', () => {
    expect(pdfPages(pdf('1 0 obj <</Type /Pages /Kids [2 0 R 3 0 R 4 0 R] /Count 3>> endobj 2 0 obj <</Type /Page>> endobj 3 0 obj <</Type/Page>> endobj 4 0 obj <</Type /Page /Parent 1 0 R>> endobj'))).toBe(3)
  })
  it('falls back to the page tree count, then to 1', () => {
    expect(pdfPages(pdf('1 0 obj <</Type /Pages /Count 7>> endobj'))).toBe(7)
    expect(pdfPages(pdf('compressed object streams'))).toBe(1)
  })
})
