import type { AppLocale } from '@/i18n/config'
import { GLOSSARY_META, HELP_META } from './meta'
import { GLOSSARY_ES, HELP_ES } from './text-es'
import { GLOSSARY_EN, HELP_EN } from './text-en'
import type { DocCategory, GlossaryTerm, HelpArticle } from './types'

export type { DocCategory, GlossaryTerm, HelpArticle } from './types'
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
