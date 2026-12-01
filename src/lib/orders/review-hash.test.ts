import { describe, expect, it } from 'vitest'
import { reviewHash } from './review-hash'

const line = (productId: string, quantity: number, unitPrice = 10) => ({ productId, variantId: null, quantity, unitPrice })

describe('reviewHash', () => {
  it('same cart, same hash (order of lines does not matter)', () => {
    expect(reviewHash([line('a', 1), line('b', 2)], { total: 30 })).toBe(reviewHash([line('b', 2), line('a', 1)], { total: 30 }))
  })
  it('changes with quantity, items, price, total or delivery', () => {
    const base = reviewHash([line('a', 1)], { total: 10, fulfillment: 'pickup' })
    expect(reviewHash([line('a', 2)], { total: 20, fulfillment: 'pickup' })).not.toBe(base)
    expect(reviewHash([line('a', 1), line('b', 1)], { total: 20, fulfillment: 'pickup' })).not.toBe(base)
    expect(reviewHash([line('a', 1, 12)], { total: 12, fulfillment: 'pickup' })).not.toBe(base)
    expect(reviewHash([line('a', 1)], { total: 15, fulfillment: 'delivery' })).not.toBe(base)
  })
})
