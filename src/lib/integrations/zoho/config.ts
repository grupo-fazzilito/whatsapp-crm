import 'server-only'
import { decrypt, encrypt } from '@/lib/whatsapp/encryption'
import { getPlatformSetting, setPlatformSetting } from '@/lib/platform/settings'
import { zohoNotifyUrl, zohoRedirectUri } from './endpoints'

// The platform's Zoho app (api-console.zoho.com, "Server-based
// Applications"), edited from Superadmin → Ajustes → Integraciones and
// stored in platform_settings['zoho_crm'] with the secret encrypted.
// ZOHO_CLIENT_ID / ZOHO_CLIENT_SECRET are the fallback.

export interface StoredZohoSettings {
  client_id?: string
  /** encrypted */
  client_secret?: string
}

export interface ZohoAppConfig {
  clientId: string
  clientSecret: string
  source: 'panel' | 'env'
}

export function buildZohoConfig(stored: StoredZohoSettings | null, env: Record<string, string | undefined>): ZohoAppConfig | null {
  if (stored?.client_id && stored.client_secret) {
    try {
      return { clientId: stored.client_id, clientSecret: decrypt(stored.client_secret), source: 'panel' }
    } catch {
      console.warn('[zoho] could not decrypt the app secret (ENCRYPTION_KEY changed?)')
    }
  }
  if (env.ZOHO_CLIENT_ID && env.ZOHO_CLIENT_SECRET) return { clientId: env.ZOHO_CLIENT_ID, clientSecret: env.ZOHO_CLIENT_SECRET, source: 'env' }
  return null
}

export async function getZohoConfig(): Promise<ZohoAppConfig | null> {
  return buildZohoConfig(await getPlatformSetting<StoredZohoSettings>('zoho_crm'), process.env)
}

export async function updateZohoSettings(update: { client_id?: string | null; client_secret?: string | null }, userId: string | null) {
  const next: StoredZohoSettings = { ...((await getPlatformSetting<StoredZohoSettings>('zoho_crm')) ?? {}) }
  if (update.client_id === null) delete next.client_id
  else if (typeof update.client_id === 'string' && update.client_id.trim()) next.client_id = update.client_id.trim()
  if (update.client_secret === null) delete next.client_secret
  else if (typeof update.client_secret === 'string' && update.client_secret.trim()) next.client_secret = encrypt(update.client_secret.trim())
  await setPlatformSetting('zoho_crm', next, userId)
}

/** Admin view: never returns the secret. */
export async function maskedZohoSettings() {
  const stored = await getPlatformSetting<StoredZohoSettings>('zoho_crm')
  const cfg = buildZohoConfig(stored, process.env)
  return {
    configured: !!cfg,
    source: cfg?.source ?? null,
    client_id: cfg?.clientId ?? '',
    secret_hint: cfg ? `••••${cfg.clientSecret.slice(-4)}` : null,
    panel_client_id: stored?.client_id ?? '',
    redirect_uri: zohoRedirectUri(),
    notify_url: zohoNotifyUrl(),
  }
}
