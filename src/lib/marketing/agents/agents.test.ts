import { describe, expect, it } from 'vitest'
import { isMarketingPath } from '@/i18n/marketing-routes'
import { AGENTS_COPY, AGENTS_PAGE_PATHS } from '.'

/** Same keys and array lengths in both languages, and no empty text. */
function sameShape(a: unknown, b: unknown, path: string): void {
  if (typeof a === 'string') {
    expect(typeof b, path).toBe('string')
    expect((a as string).trim(), path).not.toBe('')
    expect((b as string).trim(), path).not.toBe('')
    return
  }
  if (Array.isArray(a)) {
    expect(Array.isArray(b), path).toBe(true)
    expect((b as unknown[]).length, path).toBe(a.length)
    expect(a.length, path).toBeGreaterThan(0)
    a.forEach((x, i) => sameShape(x, (b as unknown[])[i], `${path}[${i}]`))
    return
  }
  if (a && typeof a === 'object') {
    expect(Object.keys(b as object).sort(), path).toEqual(Object.keys(a).sort())
    for (const k of Object.keys(a)) sameShape((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`)
    return
  }
  expect(b, path).toBe(a)
}

function allText(o: unknown): string[] {
  if (typeof o === 'string') return [o]
  if (Array.isArray(o)) return o.flatMap(allText)
  if (o && typeof o === 'object') return Object.values(o).flatMap(allText)
  return []
}

describe('AI agents pages', () => {
  it('have every text in both languages', () => {
    sameShape(AGENTS_COPY.es, AGENTS_COPY.en, 'copy')
  })

  it('keep search snippets short', () => {
    for (const lang of ['es', 'en'] as const) {
      for (const page of [AGENTS_COPY[lang].hub, AGENTS_COPY[lang].marian]) {
        expect(page.metaTitle.length, page.metaTitle).toBeLessThanOrEqual(70)
        expect(page.metaDesc.length, page.metaDesc).toBeLessThanOrEqual(170)
      }
    }
  })

  it('never show prices, tokens or «Próximamente»', () => {
    for (const text of allText(AGENTS_COPY)) {
      expect(text).not.toMatch(/S\/\s?\d|\bUSD\b|\$\s?\d|\btokens?\b|pr[oó]ximamente|coming soon/i)
      expect(text).not.toMatch(/\d+\s*(cr[eé]ditos?|credits?)\b/i)
    }
  })

  it('are public pages, and their links too', () => {
    for (const path of AGENTS_PAGE_PATHS) expect(isMarketingPath(path), path).toBe(true)
    for (const lang of ['es', 'en'] as const) {
      for (const a of AGENTS_COPY[lang].hub.agents) {
        if (a.link) expect(isMarketingPath(a.link.href), a.link.href).toBe(true)
      }
    }
    expect(new Set(AGENTS_COPY.es.hub.agents.map((a) => a.id)).size).toBe(AGENTS_COPY.es.hub.agents.length)
  })
})
