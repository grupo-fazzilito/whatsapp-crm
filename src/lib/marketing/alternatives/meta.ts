// Comparison pages (/[lang]/alternativas and /[lang]/alternativas/<slug>).
// Only slugs here, so the proxy and the sitemap don't bundle the texts.

export const ALTERNATIVES_BASE = '/alternativas'

export const COMPETITOR_SLUGS = [
  'kommo',
  'wati',
  'whaticket',
  'leadsales',
  'mercately',
  'callbell',
  'manychat',
  'respond-io',
  'beex',
  'treble',
  'b2chat',
  'cliengo',
  'sleekflow',
  'chatwoot',
  'whatsapp-business',
  'hubspot',
] as const

export type CompetitorSlug = (typeof COMPETITOR_SLUGS)[number]

export const ALTERNATIVE_PATHS: readonly string[] = [
  ALTERNATIVES_BASE,
  ...COMPETITOR_SLUGS.map((s) => `${ALTERNATIVES_BASE}/${s}`),
]
