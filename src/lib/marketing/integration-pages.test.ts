import { describe, expect, it } from 'vitest'
import es from '@/i18n/messages/es/marketing-int.json'
import en from '@/i18n/messages/en/marketing-int.json'
import { INTEGRATION_PAGES, INTEGRATION_SLUGS } from './integration-pages'
import { isMarketingPath } from '@/i18n/marketing-routes'
import sitemap from '@/app/sitemap'

const KEYS = ['name', 'metaTitle', 'metaDesc', 'h1', 'intro', 'f1', 'f2', 'f3', 'f4', 's1', 's2', 's3', 'q1', 'a1', 'q2', 'a2', 'q3', 'a3']

describe('integration pages', () => {
  it('have unique slugs, existing related pages and every text in both languages', () => {
    expect(new Set(INTEGRATION_SLUGS).size).toBe(INTEGRATION_SLUGS.length)
    for (const p of INTEGRATION_PAGES) {
      for (const r of p.related) expect(INTEGRATION_SLUGS).toContain(r)
      for (const dict of [es.mktIntPages, en.mktIntPages] as Record<string, Record<string, string>>[]) {
        for (const k of KEYS) expect(dict[p.key]?.[k], `${p.key}.${k}`).toBeTruthy()
        // Search snippets: titles ≤ 70 and descriptions ≤ 170 characters.
        expect(dict[p.key].metaTitle.length).toBeLessThanOrEqual(70)
        expect(dict[p.key].metaDesc.length).toBeLessThanOrEqual(170)
      }
    }
  })

  it('are public pages in the sitemap, in both languages', () => {
    const urls = sitemap().map((e) => e.url)
    for (const slug of INTEGRATION_SLUGS) {
      expect(isMarketingPath(`/integrations/${slug}`)).toBe(true)
      expect(urls.some((u) => u.endsWith(`/es/integrations/${slug}`))).toBe(true)
      expect(urls.some((u) => u.endsWith(`/en/integrations/${slug}`))).toBe(true)
    }
  })
})
