import { describe, expect, it } from 'vitest'
import { foldText } from './thread-search'

describe('thread search folding', () => {
  it('ignores accents and case without changing the length', () => {
    expect(foldText('Crédito ÑAndú')).toBe('credito nandu')
    const s = 'Pago 👍 Ácido'
    expect(foldText(s)).toHaveLength(s.length)
    expect(foldText(s).indexOf('acido')).toBe(s.indexOf('Ácido'))
  })
})
