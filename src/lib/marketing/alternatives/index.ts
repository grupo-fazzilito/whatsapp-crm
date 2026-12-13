import type { AppLocale } from '@/i18n/config'
import { COMPETITORS } from './competitors'
import { ALTERNATIVES_BASE, COMPETITOR_SLUGS } from './meta'
import { FEATURE_KEYS, type Cell, type CellValue, type Competitor, type FeatureKey, type Localized } from './types'

export { ALTERNATIVES_BASE, COMPETITOR_SLUGS, COMPETITORS, FEATURE_KEYS }
export type { Cell, CellValue, Competitor, FeatureKey }

/** Day the competitors' sites were read (shown under every table). */
export const CHECKED_AT = '2026-12-04'

export const FEATURE_LABEL: Record<FeatureKey, Localized<string>> = {
  whatsapp_api: { es: 'API oficial de WhatsApp (Cloud API)', en: 'Official WhatsApp API (Cloud API)' },
  coexistence: { es: 'Coexistencia: app WhatsApp Business y API en el mismo número', en: 'Coexistence: WhatsApp Business app and API on one number' },
  instagram: { es: 'Mensajes directos de Instagram', en: 'Instagram direct messages' },
  messenger: { es: 'Facebook Messenger', en: 'Facebook Messenger' },
  telegram: { es: 'Telegram', en: 'Telegram' },
  webchat: { es: 'Chat web para tu sitio', en: 'Web chat for your site' },
  comment_autoreply: { es: 'Respuesta automática a comentarios de Instagram y Facebook', en: 'Auto-reply to Instagram and Facebook comments' },
  shared_inbox: { es: 'Bandeja compartida para todo el equipo', en: 'Shared team inbox' },
  ai_agent: { es: 'Agente de IA que responde a tus clientes', en: 'AI agent that answers your customers' },
  crm_pipeline: { es: 'CRM con embudo de ventas', en: 'CRM with sales pipeline' },
  broadcasts: { es: 'Difusiones masivas con plantillas', en: 'Bulk broadcasts with templates' },
  bookings: { es: 'Reservas y citas integradas', en: 'Built-in bookings and appointments' },
  store: { es: 'Tienda en línea y catálogo', en: 'Online store and catalog' },
  api: { es: 'API pública', en: 'Public API' },
  free_plan: { es: 'Plan gratis para siempre (no solo prueba)', en: 'Free-forever plan (not just a trial)' },
  local_currency_pen: { es: 'Precios en soles', en: 'Prices in Peruvian soles' },
  spanish: { es: 'Plataforma en español', en: 'Platform in Spanish' },
}

const yes = (es?: string, en?: string): Cell => (es && en ? { v: 'yes', note: { es, en } } : { v: 'yes' })

/** Whasalia's own column: every value is true in the product today. */
export const WHASALIA: Record<FeatureKey, Cell> = {
  whatsapp_api: yes(),
  coexistence: yes(),
  instagram: yes(),
  messenger: yes(),
  telegram: yes('Bot y cuenta de Telegram Business', 'Bot and Telegram Business account'),
  webchat: yes(),
  comment_autoreply: yes('Gratis con texto fijo; con IA usa créditos', 'Free with a fixed text; with AI it uses credits'),
  shared_inbox: yes(),
  ai_agent: yes('Se paga con créditos', 'Paid with credits'),
  crm_pipeline: yes(),
  broadcasts: yes(),
  bookings: yes(),
  store: yes('Tienda en línea y catálogo en PDF', 'Online store and PDF catalog'),
  api: yes('API REST y conector MCP', 'REST API and MCP connector'),
  free_plan: yes('1 cuenta por servicio y 2 automatizaciones activas', '1 account per service and 2 active automations'),
  local_currency_pen: yes('Pago con tarjeta vía Culqi', 'Card payments via Culqi'),
  spanish: yes(),
}

export const CELL_LABEL: Record<CellValue, Localized<string>> = {
  yes: { es: 'Sí', en: 'Yes' },
  paid: { es: 'Plan superior o con costo extra', en: 'Higher plan or paid add-on' },
  partial: { es: 'Parcial', en: 'Partial' },
  no: { es: 'No', en: 'No' },
  unknown: { es: 'No figura en su web', en: 'Not shown on their site' },
}

export const ALT_UI = {
  es: {
    hubTitle: 'Alternativas a otros CRM de WhatsApp en Perú | Whasalia',
    hubH1: 'Alternativas a otros CRM de WhatsApp',
    hubMeta: 'Compara Whasalia con Kommo, Wati, Leadsales, Callbell, ManyChat, Respond.io y más: canales, IA, CRM, plan gratis y precios en soles.',
    hubIntro: 'Compara Whasalia función por función con las herramientas que más se usan en Perú y Latinoamérica. Todos los datos de cada competidor vienen de su web oficial, con la fecha en que los revisamos.',
    h2: 'Sistema CRM de mensajería WhatsApp, Messenger, Instagram, Facebook, Telegram y chat web en Perú',
    h1: (name: string) => `Alternativa a ${name}`,
    metaTitle: (name: string) => `Alternativa a ${name} en Perú: Whasalia vs ${name}`,
    metaDesc: (name: string) => `¿Buscas una alternativa a ${name}? Compara funciones y precios: Whasalia une WhatsApp, Instagram, Messenger, Telegram y chat web con IA, CRM y plan gratis en soles.`,
    eyebrow: 'Comparación',
    versus: (name: string) => `Whasalia vs ${name}`,
    tableTitle: (name: string) => `Whasalia vs ${name}: funciones`,
    feature: 'Función',
    pricingTitle: 'Precios',
    whasaliaPricing: 'Plan gratis para siempre (1 cuenta por servicio) y plan pagado con créditos incluidos: mensual en soles en Perú, o créditos prepagados en dólares en Venezuela.',
    seePricing: 'Ver precios de Whasalia',
    whyTitle: (name: string) => `Por qué elegir Whasalia en vez de ${name}`,
    faqTitle: 'Preguntas frecuentes',
    othersTitle: 'Otras comparaciones',
    viewComparison: 'Ver comparación',
    cta: 'Crear cuenta gratis',
    ctaNote: 'Sin tarjeta. Plan gratis para siempre.',
    back: 'Todas las alternativas',
    breadcrumb: 'Ruta de navegación',
    disclaimer: (name: string, date: string) =>
      `Datos de ${name} tomados de su web oficial el ${date}. Pueden cambiar: si ves algo desactualizado, escríbenos y lo corregimos. «No figura en su web» significa que no lo encontramos publicado, no que no exista. ${name} es marca de su respectivo dueño; Whasalia no está afiliada a ella.`,
    sources: 'Fuentes',
    faq: (name: string) => [
      {
        q: `¿Cuál es la mejor alternativa a ${name} en Perú?`,
        a: `Whasalia es un CRM de mensajería hecho para negocios en Perú y Venezuela: une WhatsApp (API oficial y coexistencia), Instagram, Messenger, Telegram y chat web en una sola bandeja, con agente de IA, CRM con embudo, difusiones, reservas y tienda. Tiene plan gratis para siempre y el plan pagado se cobra en soles.`,
      },
      {
        q: `¿Puedo pasarme de ${name} a Whasalia sin perder mis contactos?`,
        a: 'Sí. Exporta tus contactos en CSV o Excel y súbelos en Contactos → Importar. Luego conectas tu número de WhatsApp y tus cuentas de Instagram, Messenger y Telegram desde Canales.',
      },
      {
        q: '¿Whasalia es gratis?',
        a: 'Sí, hay un plan gratis para siempre con 1 cuenta por servicio y 2 automatizaciones activas; las automatizaciones tradicionales no usan créditos. El plan pagado da cuentas y automatizaciones ilimitadas y créditos para la IA, y se paga en soles con tarjeta en Perú, o con créditos prepagados en dólares (pagados en bolívares con Mispidi) en Venezuela.',
      },
      {
        q: '¿Necesito saber programar?',
        a: 'No. Conectas los canales con unos clics, configuras el agente de IA escribiendo cómo debe atender y armas automatizaciones desde la pantalla. La API y el conector MCP están para quien quiera integrarlos.',
      },
    ],
    hubCardDesc: (name: string) => `Whasalia vs ${name}: canales, IA, CRM y precios.`,
  },
  en: {
    hubTitle: 'Alternatives to other WhatsApp CRMs in Peru | Whasalia',
    hubH1: 'Alternatives to other WhatsApp CRMs',
    hubMeta: 'Compare Whasalia with Kommo, Wati, Leadsales, Callbell, ManyChat, Respond.io and more: channels, AI, CRM, free plan and prices in soles.',
    hubIntro: 'Compare Whasalia feature by feature with the tools most used in Peru and Latin America. Every competitor fact comes from their official site, with the date we checked it.',
    h2: 'Messaging CRM for WhatsApp, Messenger, Instagram, Facebook, Telegram and web chat in Peru',
    h1: (name: string) => `${name} alternative`,
    metaTitle: (name: string) => `${name} alternative in Peru: Whasalia vs ${name}`,
    metaDesc: (name: string) => `Looking for a ${name} alternative? Compare features and prices: Whasalia brings WhatsApp, Instagram, Messenger, Telegram and web chat together with AI, CRM and a free plan priced in soles.`,
    eyebrow: 'Comparison',
    versus: (name: string) => `Whasalia vs ${name}`,
    tableTitle: (name: string) => `Whasalia vs ${name}: features`,
    feature: 'Feature',
    pricingTitle: 'Pricing',
    whasaliaPricing: 'Free-forever plan (1 account per service) and a paid plan with credits included: monthly in soles in Peru, or prepaid credits in dollars in Venezuela.',
    seePricing: 'See Whasalia pricing',
    whyTitle: (name: string) => `Why choose Whasalia over ${name}`,
    faqTitle: 'Frequently asked questions',
    othersTitle: 'Other comparisons',
    viewComparison: 'See comparison',
    cta: 'Create a free account',
    ctaNote: 'No card needed. Free forever plan.',
    back: 'All alternatives',
    breadcrumb: 'Breadcrumb',
    disclaimer: (name: string, date: string) =>
      `${name} data taken from their official site on ${date}. It may change: if you see something outdated, write to us and we'll fix it. "Not shown on their site" means we didn't find it published, not that it doesn't exist. ${name} is a trademark of its owner; Whasalia is not affiliated with it.`,
    sources: 'Sources',
    faq: (name: string) => [
      {
        q: `What is the best ${name} alternative in Peru?`,
        a: 'Whasalia is a messaging CRM built for businesses in Peru and Venezuela: WhatsApp (official API and coexistence), Instagram, Messenger, Telegram and web chat in one inbox, with an AI agent, CRM pipeline, broadcasts, bookings and an online store. It has a free-forever plan and the paid plan is billed in soles.',
      },
      {
        q: `Can I move from ${name} to Whasalia without losing my contacts?`,
        a: 'Yes. Export your contacts as CSV or Excel and upload them in Contacts → Import. Then connect your WhatsApp number and your Instagram, Messenger and Telegram accounts from Channels.',
      },
      {
        q: 'Is Whasalia free?',
        a: 'Yes, there is a free-forever plan with 1 account per service and 2 active automations; traditional automations use no credits. The paid plan gives unlimited accounts and automations and credits for the AI, and is paid in soles by card in Peru, or with prepaid credits in dollars (paid in bolívares through Mispidi) in Venezuela.',
      },
      {
        q: 'Do I need to know how to code?',
        a: 'No. You connect channels in a few clicks, set up the AI agent by writing how it should help customers, and build automations on screen. The API and MCP connector are there for anyone who wants to integrate.',
      },
    ],
    hubCardDesc: (name: string) => `Whasalia vs ${name}: channels, AI, CRM and pricing.`,
  },
} satisfies Record<AppLocale, unknown>

export function competitor(slug: string | null | undefined): Competitor | null {
  return COMPETITORS.find((c) => c.slug === slug) ?? null
}

/** "2026-12-04" → "4 de diciembre de 2026" / "December 4, 2026". */
export function formatCheckedAt(locale: AppLocale, iso = CHECKED_AT): string {
  return new Intl.DateTimeFormat(locale === 'es' ? 'es-PE' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`))
}

/** Rows where Whasalia has it and the competitor's site shows it doesn't (or only paid / partly). */
export function advantages(c: Competitor): FeatureKey[] {
  return FEATURE_KEYS.filter((k) => {
    const v = c.features[k]?.v
    return v === 'no' || v === 'paid' || v === 'partial'
  })
}
