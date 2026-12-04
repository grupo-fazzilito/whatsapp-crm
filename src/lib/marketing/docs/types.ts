import type { AppLocale } from '@/i18n/config'

// Glossary (/glosario) and help center (/ayuda): public, indexable pages in
// es and en, also served as plain text in /llms-full.txt. Every statement
// must be true in the product today.

export type Localized<T> = Record<AppLocale, T>

export type DocCategory =
  | 'start'
  | 'channels'
  | 'inbox'
  | 'team'
  | 'ai'
  | 'crm'
  | 'sales'
  | 'marketing'
  | 'reports'
  | 'billing'
  | 'developers'

export interface GlossaryText {
  /** The term as written in this language ("Coexistencia"). */
  term: string
  /** One sentence: what it is. Used as meta description and in the index. */
  short: string
  /** Paragraphs of the term page: what it is, how it works in Whasalia, why it matters. */
  body: string[]
}

export interface GlossaryMeta {
  /** URL slug, shared by both languages (/es/glosario/<slug>, /en/glosario/<slug>). */
  slug: string
  category: DocCategory
  /** Other glossary slugs. */
  related: string[]
  /** Help article slug that explains how to use it, if any. */
  help?: string
}

export interface GlossaryTerm extends GlossaryMeta {
  text: Localized<GlossaryText>
}

export interface HelpSection {
  heading: string
  /** Paragraphs. */
  paragraphs?: string[]
  /** Numbered steps. */
  steps?: string[]
  /** Bullet list. */
  bullets?: string[]
}

export interface HelpText {
  title: string
  /** One or two sentences: what the article solves. Meta description too. */
  summary: string
  sections: HelpSection[]
}

export interface HelpMeta {
  slug: string
  category: DocCategory
  /** Glossary slugs mentioned in the article. */
  terms: string[]
  /** Other help slugs. */
  related: string[]
}

export interface HelpArticle extends HelpMeta {
  text: Localized<HelpText>
}
