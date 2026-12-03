// Integration modules of Settings → Integrations: each one is switched on
// by the business; only switched-on (or already connected) ones show their
// settings. Pure — safe on the client.

export const INTEGRATION_MODULES = ['google_calendar', 'calendly', 'woocommerce', 'vtex', 'prestashop', 'odoo', 'zoho_crm', 'api_keys', 'webhooks'] as const
export type IntegrationModule = (typeof INTEGRATION_MODULES)[number]

export const MODULE_GROUPS: { id: 'calendar' | 'stores' | 'erp' | 'crm' | 'developers'; modules: IntegrationModule[] }[] = [
  { id: 'stores', modules: ['woocommerce', 'vtex', 'prestashop'] },
  { id: 'erp', modules: ['odoo'] },
  { id: 'crm', modules: ['zoho_crm'] },
  { id: 'calendar', modules: ['google_calendar', 'calendly'] },
  { id: 'developers', modules: ['api_keys', 'webhooks'] },
]

export function isIntegrationModule(v: unknown): v is IntegrationModule {
  return typeof v === 'string' && (INTEGRATION_MODULES as readonly string[]).includes(v)
}

/** Shown when switched on, or when it is in use (so nobody loses a working setup). */
export function moduleVisible(m: IntegrationModule, enabled: Partial<Record<string, boolean>>, inUse: Partial<Record<string, boolean>>): boolean {
  if (enabled[m] === true) return true
  if (enabled[m] === false) return false
  return !!inUse[m]
}
