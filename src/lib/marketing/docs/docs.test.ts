import { describe, expect, it } from 'vitest'
import { LOCALES } from '@/i18n/config'
import { isMarketingPath } from '@/i18n/marketing-routes'
import { GLOSSARY_META, HELP_META } from './meta'
import { GLOSSARY_ES, HELP_ES } from './text-es'
import { GLOSSARY_EN, HELP_EN } from './text-en'
import { docsAsMarkdown } from './plain-text'

const glossarySlugs = new Set(GLOSSARY_META.map((g) => g.slug))
const helpSlugs = new Set(HELP_META.map((a) => a.slug))
const GLOSSARY_TEXT = { es: GLOSSARY_ES, en: GLOSSARY_EN }
const HELP_TEXT = { es: HELP_ES, en: HELP_EN }

describe('glossary and help center data', () => {
  it('has the agreed size', () => {
    expect(GLOSSARY_META.length).toBeGreaterThanOrEqual(60)
    expect(HELP_META.length).toBeGreaterThanOrEqual(15)
  })

  it('uses unique, url-safe slugs', () => {
    expect(glossarySlugs.size).toBe(GLOSSARY_META.length)
    expect(helpSlugs.size).toBe(HELP_META.length)
    for (const s of [...glossarySlugs, ...helpSlugs]) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it('has every text in both languages, and no text without a page', () => {
    for (const l of LOCALES) {
      expect(Object.keys(GLOSSARY_TEXT[l]).sort()).toEqual([...glossarySlugs].sort())
      expect(Object.keys(HELP_TEXT[l]).sort()).toEqual([...helpSlugs].sort())
      for (const g of Object.values(GLOSSARY_TEXT[l])) {
        expect(g.term.trim()).not.toBe('')
        expect(g.short.trim()).not.toBe('')
        expect(g.body.length).toBeGreaterThanOrEqual(2)
      }
      for (const a of Object.values(HELP_TEXT[l])) {
        expect(a.title.trim()).not.toBe('')
        expect(a.summary.trim()).not.toBe('')
        expect(a.sections.length).toBeGreaterThanOrEqual(2)
        for (const s of a.sections) expect((s.paragraphs?.length ?? 0) + (s.steps?.length ?? 0) + (s.bullets?.length ?? 0)).toBeGreaterThan(0)
      }
    }
  })

  it('links only to pages that exist, never to itself', () => {
    for (const g of GLOSSARY_META) {
      for (const r of g.related) {
        expect(glossarySlugs.has(r), `${g.slug} → ${r}`).toBe(true)
        expect(r).not.toBe(g.slug)
      }
      if (g.help) expect(helpSlugs.has(g.help), `${g.slug} → ayuda/${g.help}`).toBe(true)
    }
    for (const a of HELP_META) {
      for (const t of a.terms) expect(glossarySlugs.has(t), `${a.slug} → glosario/${t}`).toBe(true)
      for (const r of a.related) {
        expect(helpSlugs.has(r), `${a.slug} → ${r}`).toBe(true)
        expect(r).not.toBe(a.slug)
      }
    }
  })

  it('every page is a public, localized route', () => {
    expect(isMarketingPath('/glosario')).toBe(true)
    expect(isMarketingPath('/ayuda')).toBe(true)
    for (const s of glossarySlugs) expect(isMarketingPath(`/glosario/${s}`)).toBe(true)
    for (const s of helpSlugs) expect(isMarketingPath(`/ayuda/${s}`)).toBe(true)
  })

  it('renders the whole documentation as text for llms-full.txt', () => {
    const md = docsAsMarkdown('es', 'https://whasalia.com')
    for (const s of glossarySlugs) expect(md).toContain(`https://whasalia.com/es/glosario/${s}`)
    for (const s of helpSlugs) expect(md).toContain(`https://whasalia.com/es/ayuda/${s}`)
  })
})
