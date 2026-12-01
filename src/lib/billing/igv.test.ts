import { describe, expect, it } from 'vitest'
import { igvBreakdown } from './subscription-pricing'

describe('igvBreakdown', () => {
  it('splits a price with IGV into base and tax that add up', () => {
    expect(igvBreakdown(990)).toEqual({ base: 839, igv: 151 })
    expect(igvBreakdown(11800)).toEqual({ base: 10000, igv: 1800 })
  })
})
