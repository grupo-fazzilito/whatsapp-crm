// Public page of each integration (/[lang]/integrations/[slug]), for SEO.
// Texts live in i18n under mktIntPages.<key>. Pure.

export type IntegrationPageCategory = 'channels' | 'schedule' | 'stores' | 'erp' | 'crm' | 'dev'

export interface IntegrationPage {
  slug: string
  /** i18n key under mktIntPages and the icon name. */
  key: string
  category: IntegrationPageCategory
  related: string[]
}

export const INTEGRATION_PAGES: IntegrationPage[] = [
  { slug: 'whatsapp', key: 'whatsapp', category: 'channels', related: ['instagram', 'messenger', 'mcp'] },
  { slug: 'instagram', key: 'instagram', category: 'channels', related: ['whatsapp', 'messenger', 'web-chat'] },
  { slug: 'messenger', key: 'messenger', category: 'channels', related: ['whatsapp', 'instagram', 'telegram'] },
  { slug: 'telegram', key: 'telegram', category: 'channels', related: ['whatsapp', 'messenger', 'web-chat'] },
  { slug: 'tiktok', key: 'tiktok', category: 'channels', related: ['instagram', 'messenger', 'whatsapp'] },
  { slug: 'web-chat', key: 'webchat', category: 'channels', related: ['whatsapp', 'instagram', 'woocommerce'] },
  { slug: 'google-calendar', key: 'gcal', category: 'schedule', related: ['calendly', 'whatsapp', 'odoo'] },
  { slug: 'calendly', key: 'calendly', category: 'schedule', related: ['google-calendar', 'whatsapp', 'api'] },
  { slug: 'woocommerce', key: 'woocommerce', category: 'stores', related: ['whatsapp', 'odoo', 'prestashop'] },
  { slug: 'vtex', key: 'vtex', category: 'stores', related: ['woocommerce', 'whatsapp', 'api'] },
  { slug: 'prestashop', key: 'prestashop', category: 'stores', related: ['woocommerce', 'whatsapp', 'odoo'] },
  { slug: 'odoo', key: 'odoo', category: 'erp', related: ['woocommerce', 'whatsapp', 'api'] },
  { slug: 'zoho-crm', key: 'zoho', category: 'crm', related: ['whatsapp', 'odoo', 'api'] },
  { slug: 'mcp', key: 'mcp', category: 'dev', related: ['api', 'whatsapp', 'odoo'] },
  { slug: 'api', key: 'api', category: 'dev', related: ['mcp', 'woocommerce', 'odoo'] },
]

export const INTEGRATION_SLUGS = INTEGRATION_PAGES.map((p) => p.slug)

export function integrationPage(slug: string | undefined | null): IntegrationPage | null {
  return INTEGRATION_PAGES.find((p) => p.slug === slug) ?? null
}

/** Marketing paths of the integration pages (/integrations/<slug>). */
export const INTEGRATION_PATHS = INTEGRATION_PAGES.map((p) => `/integrations/${p.slug}`)
