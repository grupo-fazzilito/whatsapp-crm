import { describe, expect, it } from 'vitest'
import { isMarketingPath } from '@/i18n/marketing-routes'
import { ALT_UI, COMPETITORS, COMPETITOR_SLUGS, FEATURE_KEYS, WHASALIA, competitor, formatCheckedAt } from '.'

describe('comparison pages', () => {
  it('has one competitor per slug, and no extras', () => {
    expect(COMPETITORS.map((c) => c.slug).sort()).toEqual([...COMPETITOR_SLUGS].sort())
  })

  it('backs every competitor with sources and texts in both languages', () => {
    for (const c of COMPETITORS) {
      expect(c.sources.length, c.slug).toBeGreaterThan(0)
      for (const s of c.sources) expect(s, c.slug).toMatch(/^https:\/\//)
      for (const lang of ['es', 'en'] as const) {
        expect(c.positioning[lang], c.slug).toBeTruthy()
        expect(c.pricing[lang], c.slug).toBeTruthy()
        expect(c.reasons[lang].length, c.slug).toBeGreaterThan(1)
      }
      expect(c.reasons.es.length, c.slug).toBe(c.reasons.en.length)
      for (const [k, cell] of Object.entries(c.features)) {
        expect(FEATURE_KEYS as readonly string[], `${c.slug}.${k}`).toContain(k)
        if (cell?.note) expect(cell.note.es && cell.note.en, `${c.slug}.${k}`).toBeTruthy()
      }
    }
  })

  it('fills every row of the Whasalia column', () => {
    for (const k of FEATURE_KEYS) expect(WHASALIA[k].v, k).toBe('yes')
  })

  it('registers the hub and every page as public marketing paths', () => {
    expect(isMarketingPath('/alternativas')).toBe(true)
    for (const s of COMPETITOR_SLUGS) expect(isMarketingPath(`/alternativas/${s}`), s).toBe(true)
    expect(isMarketingPath('/alternativas/nope')).toBe(false)
  })

  it('titles each page «Alternativa a X»', () => {
    expect(ALT_UI.es.h1('Wati')).toBe('Alternativa a Wati')
    expect(ALT_UI.en.h1('Wati')).toBe('Wati alternative')
    expect(competitor('nope')).toBeNull()
  })

  it('writes the check date in each language', () => {
    expect(formatCheckedAt('es', '2026-12-04')).toBe('4 de diciembre de 2026')
    expect(formatCheckedAt('en', '2026-12-04')).toBe('December 4, 2026')
  })
})
