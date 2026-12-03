import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { decrypt, encrypt } from '@/lib/whatsapp/encryption'
import { getZohoConfig } from './config'
import { authStartServer, trustedAccountsServer, trustedApiDomain, ZOHO_API_VERSION, ZOHO_SCOPES, zohoRedirectUri } from './endpoints'
import { MAX_CONCURRENCY } from './model'

// Zoho CRM REST API v8 client: OAuth tokens per data center, automatic
// refresh, at most 5 calls at once per connection, and a count of the API
// credits spent today (Free edition: 5,000 per 24 h).
//   Tokens:  https://www.zoho.com/crm/developer/docs/api/v8/access-refresh.html
//            https://www.zoho.com/crm/developer/docs/api/v8/refresh.html
//            https://www.zoho.com/crm/developer/docs/api/v8/revoke-tokens.html
//   Limits:  https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html

export class ZohoApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string | null = null, readonly body: unknown = null) {
    super(message)
    this.name = 'ZohoApiError'
  }
  /** The refresh token no longer works (revoked, app removed, user deleted): the business must reconnect. */
  get invalidGrant(): boolean {
    return this.code === 'invalid_code' || this.code === 'invalid_client' || this.code === 'invalid_grant' || this.code === 'INVALID_OAUTHTOKEN'
  }
  /** Daily credits or concurrency exhausted: wait, don't count it as a failure of the record. */
  get rateLimited(): boolean {
    return this.status === 429 || this.code === 'TOO_MANY_REQUESTS' || this.code === 'LIMIT_REACHED' || this.code === 'API_LIMIT_EXCEEDED'
  }
}

export interface TokenResponse {
  access_token: string
  refresh_token?: string
  api_domain?: string
  expires_in?: number
  token_type?: string
}

const TIMEOUT_MS = 20_000

// ------------------------------------------------------------------ OAuth

export async function buildAuthUrl(state: string): Promise<string | null> {
  const cfg = await getZohoConfig()
  if (!cfg) return null
  const u = new URL(`${authStartServer()}/oauth/v2/auth`)
  u.searchParams.set('scope', ZOHO_SCOPES.join(','))
  u.searchParams.set('client_id', cfg.clientId)
  u.searchParams.set('response_type', 'code')
  // offline → a refresh token; consent → a new one on every reconnect.
  u.searchParams.set('access_type', 'offline')
  u.searchParams.set('prompt', 'consent')
  u.searchParams.set('redirect_uri', zohoRedirectUri())
  u.searchParams.set('state', state)
  return u.toString()
}

async function tokenCall(accountsServer: string, params: Record<string, string>): Promise<TokenResponse> {
  const cfg = await getZohoConfig()
  if (!cfg) throw new ZohoApiError('zoho_not_configured', 500)
  const server = trustedAccountsServer(accountsServer)
  if (!server) throw new ZohoApiError('untrusted_accounts_server', 400)
  const res = await fetch(`${server}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...params, client_id: cfg.clientId, client_secret: cfg.clientSecret }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const body = (await res.json().catch(() => null)) as (TokenResponse & { error?: string }) | null
  // Zoho answers some token errors with HTTP 200 and { error: "invalid_code" }.
  if (!res.ok || !body?.access_token) throw new ZohoApiError(body?.error || `token ${res.status}`, res.status, body?.error ?? null, body)
  return body
}

/** Grant token (valid 2 minutes) → access + refresh token, at the user's data center. */
export function exchangeCode(code: string, accountsServer: string): Promise<TokenResponse> {
  return tokenCall(accountsServer, { grant_type: 'authorization_code', code, redirect_uri: zohoRedirectUri() })
}

export function refreshAccessToken(accountsServer: string, refreshToken: string): Promise<TokenResponse> {
  return tokenCall(accountsServer, { grant_type: 'refresh_token', refresh_token: refreshToken })
}

/** Revokes the refresh token (and every access token made with it). Best effort. */
export async function revokeRefreshToken(accountsServer: string, refreshToken: string): Promise<boolean> {
  const server = trustedAccountsServer(accountsServer)
  if (!server) return false
  const u = new URL(`${server}/oauth/v2/token/revoke`)
  u.searchParams.set('token', refreshToken)
  const res = await fetch(u, { method: 'POST', signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => null)
  return !!res?.ok
}

// ------------------------------------------------------------------ limiter

const slots = new Map<string, { active: number; waiting: (() => void)[] }>()

/** At most MAX_CONCURRENCY calls at once per connection (in this process). */
async function withSlot<T>(key: string, fn: () => Promise<T>): Promise<T> {
  let s = slots.get(key)
  if (!s) slots.set(key, (s = { active: 0, waiting: [] }))
  const slot = s
  if (slot.active >= MAX_CONCURRENCY) await new Promise<void>((r) => slot.waiting.push(r))
  slot.active++
  try {
    return await fn()
  } finally {
    slot.active--
    slot.waiting.shift()?.()
    if (!slot.active && !slot.waiting.length) slots.delete(key)
  }
}

// ------------------------------------------------------------------ client

export interface ConnectionAuth {
  id: string
  accounts_server: string
  api_domain: string
}

const refreshing = new Map<string, Promise<string>>()

export interface RecordResult {
  code: string
  status: string
  message?: string
  action?: string
  details?: Record<string, unknown> & { id?: string; api_name?: string }
}

export interface ZohoField {
  api_name: string
  display_label: string
  data_type: string
  read_only?: boolean
  system_mandatory?: boolean
  pick_list_values?: { display_value: string; actual_value: string; type?: string }[]
}

export class ZohoClient {
  constructor(readonly conn: ConnectionAuth) {}

  static async forConnection(connectionId: string): Promise<ZohoClient> {
    const c = await prisma.zoho_connections.findUniqueOrThrow({ where: { id: connectionId }, select: { id: true, accounts_server: true, api_domain: true } })
    return new ZohoClient(c)
  }

  /** Valid access token; refreshed (once at a time) when it expires within 2 minutes. */
  async token(force = false): Promise<string> {
    const row = await prisma.zoho_connections.findUniqueOrThrow({ where: { id: this.conn.id }, select: { access_token: true, token_expires_at: true, refresh_token: true } })
    if (!force && row.access_token && row.token_expires_at && new Date(row.token_expires_at).getTime() - Date.now() > 120_000) {
      try {
        return decrypt(row.access_token)
      } catch {
        // fall through to a refresh
      }
    }
    const running = refreshing.get(this.conn.id)
    if (running) return running
    const p = (async () => {
      try {
        const t = await refreshAccessToken(this.conn.accounts_server, decrypt(row.refresh_token))
        await this.countCredits(1)
        await prisma.zoho_connections.update({
          where: { id: this.conn.id },
          data: { access_token: encrypt(t.access_token), token_expires_at: new Date(Date.now() + (t.expires_in ?? 3600) * 1000), updated_at: new Date() },
        })
        return t.access_token
      } catch (err) {
        if (err instanceof ZohoApiError && err.invalidGrant) {
          await prisma.zoho_connections.update({ where: { id: this.conn.id }, data: { status: 'invalid', last_error: 'invalid_token', updated_at: new Date() } }).catch(() => {})
        }
        throw err
      } finally {
        refreshing.delete(this.conn.id)
      }
    })()
    refreshing.set(this.conn.id, p)
    return p
  }

  /** Adds API credits to today's count (UTC day; Zoho counts a rolling 24 h). */
  async countCredits(n: number) {
    await prisma.$executeRaw`UPDATE public.zoho_connections
      SET credits_used = CASE WHEN credits_day = (now() AT TIME ZONE 'utc')::date THEN credits_used + ${n}::int ELSE ${n}::int END,
          credits_day = (now() AT TIME ZONE 'utc')::date
      WHERE id = ${this.conn.id}::uuid`
  }

  /** One API call: JSON in/out, null on 204 (no content). */
  async request<T = Record<string, unknown>>(method: string, path: string, opts: { query?: Record<string, string>; body?: unknown; credits?: number } = {}): Promise<T | null> {
    const domain = trustedApiDomain(this.conn.api_domain)
    if (!domain) throw new ZohoApiError('untrusted_api_domain', 400)
    const url = new URL(`${domain}/crm/${ZOHO_API_VERSION}${path}`)
    for (const [k, v] of Object.entries(opts.query ?? {})) url.searchParams.set(k, v)
    const call = async (token: string) =>
      withSlot(this.conn.id, () =>
        fetch(url, {
          method,
          headers: { Authorization: `Zoho-oauthtoken ${token}`, ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
          body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        }),
      )
    let res = await call(await this.token())
    if (res.status === 401) res = await call(await this.token(true))
    await this.countCredits(opts.credits ?? 1)
    if (res.status === 204) return null
    const body = (await res.json().catch(() => null)) as (Record<string, unknown> & { code?: string; message?: string }) | null
    // 207 = some records of a batch failed: the caller reads each result.
    if (!res.ok && res.status !== 207) {
      const first = Array.isArray(body?.data) ? (body!.data as RecordResult[])[0] : null
      const code = body?.code ?? first?.code ?? null
      throw new ZohoApiError(body?.message || first?.message || `zoho ${res.status}`, res.status, code, body)
    }
    return body as T
  }

  // ---------------------------------------------------------------- org and metadata

  async org(): Promise<{ id: string | null; name: string | null }> {
    const r = await this.request<{ org?: { id?: string; company_name?: string }[] }>('GET', '/org')
    const o = r?.org?.[0]
    return { id: o?.id ? String(o.id) : null, name: o?.company_name ?? null }
  }

  async currentUser(): Promise<{ name: string | null; email: string | null }> {
    const r = await this.request<{ users?: { full_name?: string; email?: string }[] }>('GET', '/users', { query: { type: 'CurrentUser' } })
    const u = r?.users?.[0]
    return { name: u?.full_name ?? null, email: u?.email ?? null }
  }

  /** Fields metadata API: https://www.zoho.com/crm/developer/docs/api/v8/field-meta.html */
  async fields(module: 'Leads' | 'Contacts' | 'Deals'): Promise<ZohoField[]> {
    const r = await this.request<{ fields?: ZohoField[] }>('GET', '/settings/fields', { query: { module } })
    return r?.fields ?? []
  }

  // ---------------------------------------------------------------- records

  /**
   * Upsert (insert or update by duplicate check), up to 100 records:
   * https://www.zoho.com/crm/developer/docs/api/v8/upsert-records.html
   * Only system duplicate fields (Email in Leads/Contacts) or fields marked
   * unique may go in duplicate_check_fields.
   */
  async upsert(module: string, records: Record<string, unknown>[], duplicateCheck: string[]): Promise<RecordResult[]> {
    const r = await this.request<{ data?: RecordResult[] }>('POST', `/${module}/upsert`, {
      body: { data: records, duplicate_check_fields: duplicateCheck, trigger: ['workflow'] },
      credits: Math.max(1, Math.ceil(records.length / 10)),
    })
    return r?.data ?? []
  }

  /** Update records by id, up to 100: https://www.zoho.com/crm/developer/docs/api/v8/update-records.html */
  async update(module: string, records: (Record<string, unknown> & { id: string })[]): Promise<RecordResult[]> {
    const r = await this.request<{ data?: RecordResult[] }>('PUT', `/${module}`, { body: { data: records, trigger: ['workflow'] }, credits: Math.max(1, Math.ceil(records.length / 10)) })
    return r?.data ?? []
  }

  /** Insert records, up to 100: https://www.zoho.com/crm/developer/docs/api/v8/insert-records.html */
  async insert(module: string, records: Record<string, unknown>[]): Promise<RecordResult[]> {
    const r = await this.request<{ data?: RecordResult[] }>('POST', `/${module}`, { body: { data: records, trigger: ['workflow'] }, credits: Math.max(1, Math.ceil(records.length / 10)) })
    return r?.data ?? []
  }

  /** Records by id (up to 100): https://www.zoho.com/crm/developer/docs/api/v8/get-records.html */
  async getByIds(module: string, ids: string[], fields: string[]): Promise<Record<string, unknown>[]> {
    if (!ids.length) return []
    const r = await this.request<{ data?: Record<string, unknown>[] }>('GET', `/${module}`, { query: { ids: ids.slice(0, 100).join(','), fields: fields.slice(0, 50).join(',') } })
    return r?.data ?? []
  }

  /** A single record (a converted Lead too: Converted__s and, when Zoho sends it, $converted_detail). */
  async getRecord(module: string, id: string): Promise<Record<string, unknown> | null> {
    try {
      const r = await this.request<{ data?: Record<string, unknown>[] }>('GET', `/${module}/${id}`)
      return r?.data?.[0] ?? null
    } catch (err) {
      if (err instanceof ZohoApiError && (err.status === 404 || err.status === 400)) return null
      throw err
    }
  }

  /** Page of records (backfill from Zoho). */
  async list(module: string, fields: string[], page: number, perPage = 200): Promise<{ data: Record<string, unknown>[]; more: boolean }> {
    const r = await this.request<{ data?: Record<string, unknown>[]; info?: { more_records?: boolean } }>('GET', `/${module}`, {
      query: { fields: fields.slice(0, 50).join(','), page: String(page), per_page: String(perPage) },
    })
    return { data: r?.data ?? [], more: !!r?.info?.more_records }
  }

  /** Search by email or phone (all phone fields): https://www.zoho.com/crm/developer/docs/api/v8/search-records.html */
  async search(module: string, by: { email?: string; phone?: string }): Promise<Record<string, unknown>[]> {
    const query: Record<string, string> = by.email ? { email: by.email } : by.phone ? { phone: by.phone } : {}
    if (!Object.keys(query).length) return []
    const r = await this.request<{ data?: Record<string, unknown>[] }>('GET', `/${module}/search`, { query })
    return r?.data ?? []
  }

  /** Note on a record: https://www.zoho.com/crm/developer/docs/api/v8/create-notes.html */
  async addNote(module: string, id: string, title: string, content: string): Promise<RecordResult | null> {
    const r = await this.request<{ data?: RecordResult[] }>('POST', '/Notes', {
      body: { data: [{ Note_Title: title, Note_Content: content, Parent_Id: { module: { api_name: module }, id } }] },
    })
    return r?.data?.[0] ?? null
  }

  /** Tags by name (created when missing): https://www.zoho.com/crm/developer/docs/api/v8/add-tags.html */
  async addTags(module: string, ids: string[], names: string[]) {
    if (!names.length || !ids.length) return
    await this.request('POST', `/${module}/actions/add_tags`, { body: { tags: names.map((name) => ({ name })), ids, over_write: false } })
  }

  /** https://www.zoho.com/crm/developer/docs/api/v8/remove-tags.html */
  async removeTags(module: string, ids: string[], names: string[]) {
    if (!names.length || !ids.length) return
    await this.request('POST', `/${module}/actions/remove_tags`, { body: { tags: names.map((name) => ({ name })), ids } })
  }

  /**
   * Converts a Lead (5 credits): https://www.zoho.com/crm/developer/docs/api/v8/convert-lead.html
   * → the new Contact (and Account when the Lead had a company).
   */
  async convertLead(id: string): Promise<{ contactId: string | null; accountId: string | null }> {
    const r = await this.request<{ data?: { details?: { Contacts?: { id?: string } | string; Accounts?: { id?: string } | string | null } }[] }>(
      'POST',
      `/Leads/${id}/actions/convert`,
      { body: { data: [{ overwrite: true, notify_lead_owner: false, notify_new_entity_owner: false }] }, credits: 5 },
    )
    const d = r?.data?.[0]?.details
    const idOf = (v: unknown) => (typeof v === 'string' ? v : v && typeof v === 'object' && 'id' in v ? String((v as { id: unknown }).id) : null)
    return { contactId: idOf(d?.Contacts), accountId: idOf(d?.Accounts) }
  }

  // ---------------------------------------------------------------- notifications (Watch API)

  /**
   * Enables a channel (https://www.zoho.com/crm/developer/docs/api/v8/notifications/enable.html).
   * Channels last at most one week; renewed with PUT before they expire
   * (https://www.zoho.com/crm/developer/docs/api/v8/notifications/update-details.html).
   */
  async watch(method: 'POST' | 'PUT', w: { channelId: string; token: string; notifyUrl: string; expiry: Date; events: string[] }) {
    await this.request(method, '/actions/watch', {
      body: {
        watch: [
          {
            channel_id: Number(w.channelId),
            events: w.events,
            notify_url: w.notifyUrl,
            token: w.token,
            channel_expiry: w.expiry.toISOString().replace(/\.\d{3}Z$/, '+00:00'),
            notify_on_related_action: false,
          },
        ],
      },
    })
  }

  /** https://www.zoho.com/crm/developer/docs/api/v8/notifications/disable.html */
  async unwatch(channelId: string) {
    await this.request('DELETE', '/actions/watch', { query: { channel_ids: channelId } })
  }
}

/** First error of a batch result, as text. */
export function resultError(r: RecordResult | undefined): string {
  if (!r) return 'no_result'
  const field = r.details?.api_name ? ` (${r.details.api_name})` : ''
  return `${r.code}${field}: ${r.message ?? ''}`.slice(0, 300)
}
