import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const { originMatches } = await import('./engine')

describe('origin_touch trigger', () => {
  const ad = { source_type: 'ad', link_id: null, source_id: 'AD1' }
  const link = { source_type: 'link', link_id: 'L1', source_id: null }

  it('fires for any origin by default, never without one', () => {
    expect(originMatches({}, ad)).toBe(true)
    expect(originMatches({ source: 'any' }, link)).toBe(true)
    expect(originMatches({}, undefined)).toBe(false)
  })

  it('filters by source, link and ad id', () => {
    expect(originMatches({ source: 'ad' }, ad)).toBe(true)
    expect(originMatches({ source: 'ad' }, link)).toBe(false)
    expect(originMatches({ source: 'ad', ad_id: 'AD1' }, ad)).toBe(true)
    expect(originMatches({ source: 'ad', ad_id: 'AD2' }, ad)).toBe(false)
    expect(originMatches({ source: 'ad', ad_id: '  ' }, ad)).toBe(true)
    expect(originMatches({ source: 'link', link_id: 'L1' }, link)).toBe(true)
    expect(originMatches({ source: 'link', link_id: 'L2' }, link)).toBe(false)
    expect(originMatches({ source: 'link' }, link)).toBe(true)
  })
})
