// Zoho CRM endpoints (REST API v8) and the multi data-center rules.
//
// OAuth for server-based apps:
//   https://www.zoho.com/crm/developer/docs/api/v8/auth-request.html
// Multi DC: the consent starts at accounts.zoho.com and Zoho sends the user's
// data center back in the callback (`location`, `accounts-server`); the token
// response carries the matching `api_domain`. Tokens and every API call must
// use those, never the US defaults:
//   https://www.zoho.com/crm/developer/docs/api/v8/multi-dc.html
//
// `accounts-server` comes in the query string, so it is only trusted when it
// is one of Zoho's own accounts hosts (the client secret is sent to it).
// ZOHO_API_MOCK_URL points everything at a local mock outside production.
import { siteUrl } from '@/lib/integrations/google/endpoints'

export const ZOHO_API_VERSION = 'v8'

/** Scopes asked at consent (records, notes and tags; field metadata; notifications; org and user names). */
export const ZOHO_SCOPES = [
  'ZohoCRM.modules.ALL',
  'ZohoCRM.settings.fields.READ',
  'ZohoCRM.notifications.ALL',
  'ZohoCRM.org.READ',
  'ZohoCRM.users.READ',
] as const

/** Where every consent starts (Zoho redirects EU/IN/AU/JP/CA/SA/UK users; China has its own). */
export const DEFAULT_ACCOUNTS_SERVER = 'https://accounts.zoho.com'

const ACCOUNTS_RE = /^https:\/\/accounts\.(zoho\.(com|eu|in|com\.au|jp|sa|uk|com\.cn)|zohocloud\.ca)$/
const API_RE = /^https:\/\/(www\.)?zohoapis\.(com|eu|in|com\.au|jp|sa|uk|com\.cn|ca)$/

function mockBase(env: Record<string, string | undefined>): string | null {
  const mock = env.ZOHO_API_MOCK_URL?.replace(/\/$/, '')
  return mock && env.NODE_ENV !== 'production' ? mock : null
}

/** A Zoho accounts server we may send the client secret to, or null. */
export function trustedAccountsServer(raw: string | null | undefined, env: Record<string, string | undefined> = process.env): string | null {
  if (!raw) return null
  const v = raw.trim().replace(/\/$/, '')
  const mock = mockBase(env)
  if (mock && v === mock) return v
  return ACCOUNTS_RE.test(v) ? v : null
}

/** A Zoho API domain we may send the access token to, or null. */
export function trustedApiDomain(raw: string | null | undefined, env: Record<string, string | undefined> = process.env): string | null {
  if (!raw) return null
  const v = raw.trim().replace(/\/$/, '')
  const mock = mockBase(env)
  if (mock && v === mock) return v
  return API_RE.test(v) ? v : null
}

/** Accounts server to start the consent at. */
export function authStartServer(env: Record<string, string | undefined> = process.env): string {
  return mockBase(env) ?? DEFAULT_ACCOUNTS_SERVER
}

/** Data center label (US, EU, IN…) of an accounts server, for the card. */
export function dataCenterOf(accountsServer: string): string {
  const host = accountsServer.replace(/^https:\/\//, '')
  if (host === 'accounts.zohocloud.ca') return 'CA'
  const tld = host.replace(/^accounts\.zoho\./, '')
  return ({ com: 'US', eu: 'EU', in: 'IN', 'com.au': 'AU', jp: 'JP', sa: 'SA', uk: 'UK', 'com.cn': 'CN' } as Record<string, string>)[tld] ?? tld.toUpperCase()
}

export function zohoRedirectUri(env: Record<string, string | undefined> = process.env): string {
  return `${siteUrl(env)}/api/integrations/zoho/callback`
}

export function zohoNotifyUrl(env: Record<string, string | undefined> = process.env): string {
  return `${siteUrl(env)}/api/integrations/zoho/notify`
}

/** Zoho only reaches public HTTPS addresses. */
export function notificationsSupported(env: Record<string, string | undefined> = process.env): boolean {
  return zohoNotifyUrl(env).startsWith('https://') || !!mockBase(env)
}
