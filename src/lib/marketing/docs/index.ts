import type { AppLocale } from '@/i18n/config'
import { GLOSSARY_META, HELP_META } from './meta'
import { GLOSSARY_ES, HELP_ES } from './text-es'
import { GLOSSARY_EN, HELP_EN } from './text-en'
import type { DocCategory, GlossaryTerm, HelpArticle } from './types'
import type { SearchDoc } from './search'
import { GLOSSARY_BASE as GLOSSARY_BASE_PATH, HELP_BASE as HELP_BASE_PATH } from './meta'

export type { DocCategory, GlossaryTerm, HelpArticle } from './types'
export type { SearchDoc } from './search'
export { GLOSSARY_BASE, HELP_BASE } from './meta'

export const GLOSSARY: GlossaryTerm[] = GLOSSARY_META.map((m) => ({ ...m, text: { es: GLOSSARY_ES[m.slug], en: GLOSSARY_EN[m.slug] } }))
export const HELP_ARTICLES: HelpArticle[] = HELP_META.map((m) => ({ ...m, text: { es: HELP_ES[m.slug], en: HELP_EN[m.slug] } }))

/** Order in which categories are listed. */
export const DOC_CATEGORIES: DocCategory[] = ['start', 'channels', 'inbox', 'team', 'ai', 'crm', 'sales', 'marketing', 'reports', 'billing', 'developers']

export const CATEGORY_LABEL: Record<AppLocale, Record<DocCategory, string>> = {
  es: {
    start: 'Primeros pasos',
    channels: 'Canales',
    inbox: 'Bandeja compartida',
    team: 'Equipo y permisos',
    ai: 'Agentes de IA',
    crm: 'CRM',
    sales: 'Ventas y reservas',
    marketing: 'Difusiones y automatizaciones',
    reports: 'Reportes',
    billing: 'Planes y créditos',
    developers: 'API e integraciones',
  },
  en: {
    start: 'Getting started',
    channels: 'Channels',
    inbox: 'Shared inbox',
    team: 'Team and permissions',
    ai: 'AI agents',
    crm: 'CRM',
    sales: 'Sales and bookings',
    marketing: 'Broadcasts and automations',
    reports: 'Reports',
    billing: 'Plans and credits',
    developers: 'API and integrations',
  },
}

export const DOCS_UI = {
  es: {
    glossary: 'Glosario',
    glossaryTitle: 'Glosario de Whasalia: términos de WhatsApp, CRM y atención al cliente',
    glossaryIntro: 'Qué significa cada término que vas a encontrar en Whasalia y en la atención por WhatsApp, Instagram y Messenger, y cómo funciona en la plataforma.',
    glossaryMeta: 'Glosario de WhatsApp Business API, bandeja compartida, CRM, agentes de IA y créditos: cada término explicado y cómo funciona en Whasalia.',
    help: 'Centro de ayuda',
    helpTitle: 'Centro de ayuda de Whasalia',
    helpIntro: 'Guías paso a paso para conectar tus canales, atender en equipo, configurar la IA y vender por chat.',
    helpMeta: 'Guías paso a paso de Whasalia: conectar WhatsApp, Instagram y Messenger, bandeja compartida, agentes de IA, CRM, difusiones, reportes y planes.',
    related: 'Términos relacionados',
    relatedHelp: 'Artículos relacionados',
    howTo: 'Cómo se usa en Whasalia',
    inArticle: 'Términos de este artículo',
    back: 'Volver',
    all: 'Todos',
    cta: 'Crear cuenta gratis',
    ctaNote: 'Plan gratis para siempre, sin tarjeta.',
    articlesNav: 'Artículos de ayuda',
    sidebarSearch: 'Buscar en la ayuda…',
    prev: 'Anterior',
    next: 'Siguiente',
    searchLabel: 'Buscar en la ayuda y el glosario',
    searchPlaceholder: 'Busca una palabra o función: coexistencia, créditos, etiquetas…',
    noResults: 'No encontramos nada con esas palabras. Prueba con otra palabra o con menos palabras.',
    results: (n: number) => (n === 1 ? '1 resultado' : `${n} resultados`),
    kindTerm: 'Glosario',
    kindArticle: 'Ayuda',
    clear: 'Borrar búsqueda',
    terms: (n: number) => `${n} términos`,
    articles: (n: number) => `${n} artículos`,
  },
  en: {
    glossary: 'Glossary',
    glossaryTitle: 'Whasalia glossary: WhatsApp, CRM and customer service terms',
    glossaryIntro: 'What each term you will find in Whasalia and in customer service over WhatsApp, Instagram and Messenger means, and how it works in the platform.',
    glossaryMeta: 'Glossary of WhatsApp Business API, shared inbox, CRM, AI agents and credits: every term explained and how it works in Whasalia.',
    help: 'Help center',
    helpTitle: 'Whasalia help center',
    helpIntro: 'Step-by-step guides to connect your channels, work as a team, set up the AI and sell over chat.',
    helpMeta: 'Whasalia step-by-step guides: connect WhatsApp, Instagram and Messenger, shared inbox, AI agents, CRM, broadcasts, reports and plans.',
    related: 'Related terms',
    relatedHelp: 'Related articles',
    howTo: 'How to use it in Whasalia',
    inArticle: 'Terms in this article',
    back: 'Back',
    all: 'All',
    cta: 'Create a free account',
    ctaNote: 'Free forever plan, no card needed.',
    articlesNav: 'Help articles',
    sidebarSearch: 'Search the help center…',
    prev: 'Previous',
    next: 'Next',
    searchLabel: 'Search the help center and glossary',
    searchPlaceholder: 'Search a word or feature: coexistence, credits, tags…',
    noResults: 'Nothing matches those words. Try another word or fewer words.',
    results: (n: number) => (n === 1 ? '1 result' : `${n} results`),
    kindTerm: 'Glossary',
    kindArticle: 'Help',
    clear: 'Clear search',
    terms: (n: number) => `${n} terms`,
    articles: (n: number) => `${n} articles`,
  },
} satisfies Record<AppLocale, unknown>

export function glossaryTerm(slug: string | null | undefined): GlossaryTerm | null {
  return GLOSSARY.find((g) => g.slug === slug) ?? null
}

export function helpArticle(slug: string | null | undefined): HelpArticle | null {
  return HELP_ARTICLES.find((a) => a.slug === slug) ?? null
}

/** Terms sorted alphabetically in a language (accents ignored). */
export function sortedGlossary(locale: AppLocale): GlossaryTerm[] {
  const c = new Intl.Collator(locale, { sensitivity: 'base' })
  return [...GLOSSARY].sort((a, b) => c.compare(a.text[locale].term, b.text[locale].term))
}

/** First letter for the A–Z index ("Á" → "A"). */
export function initialOf(term: string): string {
  return (term.normalize('NFD')[0] ?? '#').toUpperCase()
}

/** Everything searchable in one language (glossary terms and help articles). */
export function searchIndex(locale: AppLocale): SearchDoc[] {
  const terms = GLOSSARY.map((g): SearchDoc => {
    const t = g.text[locale]
    return { kind: 'term', url: `/${locale}${GLOSSARY_BASE_PATH}/${g.slug}`, title: t.term, short: t.short, body: t.body.join(' ') }
  })
  const articles = HELP_ARTICLES.map((a): SearchDoc => {
    const t = a.text[locale]
    const body = t.sections.flatMap((s) => [s.heading, ...(s.paragraphs ?? []), ...(s.steps ?? []), ...(s.bullets ?? [])]).join(' ')
    return { kind: 'article', url: `/${locale}${HELP_BASE_PATH}/${a.slug}`, title: t.title, short: t.summary, body }
  })
  return [...terms, ...articles]
}

/** Help articles in reading order: by category, then as listed. */
export function orderedHelp(): HelpArticle[] {
  return DOC_CATEGORIES.flatMap((c) => HELP_ARTICLES.filter((a) => a.category === c))
}
