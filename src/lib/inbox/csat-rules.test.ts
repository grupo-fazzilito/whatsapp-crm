import { describe, expect, it } from 'vitest'
import { cleanCsatSettings, csatSettingsOf, parseRating, ratingReplyId, skipsSurvey } from './csat-rules'
import { summarizeCsat } from '@/lib/reports/csat'

describe('csat rules', () => {
  it('is off unless the business turned it on', () => {
    expect(csatSettingsOf(null)).toEqual({ enabled: false, question: '' })
    expect(csatSettingsOf({ inbox: { csat: { enabled: true, question: '  ¿Qué tal?  ' } } })).toEqual({ enabled: true, question: '¿Qué tal?' })
    expect(cleanCsatSettings({ enabled: 'yes' }).enabled).toBe(false)
  })

  it('reads ratings from taps, numbers, keycaps and stars', () => {
    expect(parseRating(null, ratingReplyId('abc', 4))).toBe(4)
    expect(parseRating('5')).toBe(5)
    expect(parseRating(' 3/5 ')).toBe(3)
    expect(parseRating('2.')).toBe(2)
    expect(parseRating('4️⃣')).toBe(4)
    expect(parseRating('⭐⭐⭐')).toBe(3)
    expect(parseRating('6')).toBeNull()
    expect(parseRating('quiero 2 polos')).toBeNull()
    expect(parseRating(null, 'menu:1')).toBeNull()
  })

  it('skips spam and wrong numbers', () => {
    expect(skipsSurvey('Spam o equivocado')).toBe(true)
    expect(skipsSurvey('Wrong number')).toBe(true)
    expect(skipsSurvey('Venta cerrada')).toBe(false)
    expect(skipsSurvey(null)).toBe(false)
  })
})

describe('summarizeCsat', () => {
  it('averages, counts satisfied and groups by agent', () => {
    const at = new Date('2026-12-01T10:00:00Z')
    const s = summarizeCsat(
      [
        { conversation_id: 'c1', agent_id: 'a', rating: 5, comment: null, answered_at: at },
        { conversation_id: 'c2', agent_id: 'a', rating: 2, comment: 'Lento', answered_at: at },
        { conversation_id: 'c3', agent_id: 'b', rating: 4, comment: null, answered_at: at },
        { conversation_id: 'c4', agent_id: 'b', rating: null, comment: null, answered_at: null },
      ],
      (id) => (id === 'a' ? 'Ana' : 'Beto'),
    )
    expect(s.sent).toBe(4)
    expect(s.answered).toBe(3)
    expect(s.average).toBe(3.7)
    expect(s.satisfied).toBe(2)
    expect(s.byRating).toEqual([0, 1, 0, 1, 1])
    expect(s.byAgent[0]).toMatchObject({ name: 'Ana', answered: 2, average: 3.5, satisfiedRate: 0.5 })
    expect(s.comments).toEqual([{ conversationId: 'c2', rating: 2, comment: 'Lento', at: at.toISOString(), agent: 'Ana' }])
  })
})
