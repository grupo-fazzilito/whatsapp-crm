import type { AppLocale } from '@/i18n/config'
import { CATEGORY_LABEL, DOCS_UI, DOC_CATEGORIES, GLOSSARY_BASE, HELP_ARTICLES, HELP_BASE, sortedGlossary } from './index'

// The whole glossary and help center as Markdown, for /llms-full.txt.

export function docsAsMarkdown(locale: AppLocale, site: string): string {
  const ui = DOCS_UI[locale]
  const url = (p: string) => `${site}/${locale}${p}`
  const out: string[] = [`## ${ui.help}`, '']
  for (const c of DOC_CATEGORIES) {
    const list = HELP_ARTICLES.filter((a) => a.category === c)
    if (!list.length) continue
    out.push(`### ${CATEGORY_LABEL[locale][c]}`, '')
    for (const a of list) {
      const t = a.text[locale]
      out.push(`#### ${t.title}`, '', `URL: ${url(`${HELP_BASE}/${a.slug}`)}`, '', t.summary, '')
      for (const s of t.sections) {
        out.push(`**${s.heading}**`, '')
        for (const p of s.paragraphs ?? []) out.push(p, '')
        if (s.steps) out.push(...s.steps.map((x, i) => `${i + 1}. ${x}`), '')
        if (s.bullets) out.push(...s.bullets.map((x) => `- ${x}`), '')
      }
    }
  }
  out.push(`## ${ui.glossary}`, '')
  for (const g of sortedGlossary(locale)) {
    const t = g.text[locale]
    out.push(`### ${t.term}`, '', `URL: ${url(`${GLOSSARY_BASE}/${g.slug}`)}`, '', t.short, '', ...t.body.flatMap((p) => [p, '']))
  }
  return out.join('\n')
}
