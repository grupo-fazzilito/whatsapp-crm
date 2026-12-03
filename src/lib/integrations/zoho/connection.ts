import 'server-only'
import crypto from 'crypto'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/db/prisma'
import { decrypt, encrypt } from '@/lib/whatsapp/encryption'
import { exchangeCode, revokeRefreshToken, ZohoApiError, ZohoClient, type ZohoField } from './api'
import { notificationsSupported, trustedAccountsServer, trustedApiDomain, zohoNotifyUrl } from './endpoints'
import { normalizeSettings, receivesFromZoho, type ZohoSettings } from './model'

// Connecting, disconnecting and the Notification (Watch) channel of a
// workspace's Zoho CRM.

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** Fields cached from the Fields metadata API (mapping screen, stage list, what exists in Contacts). */
export interface ZohoMeta {
  lead_fields?: { api_name: string; label: string; type: string; mandatory: boolean }[]
  contact_fields?: string[]
  deal_stages?: string[]
  fields_at?: string
}

/** Every edit or creation in these modules reaches us; deletes only drop our link. */
export const WATCH_EVENTS = ['Leads.all', 'Contacts.all', 'Deals.all']
/** Zoho keeps a channel at most one week; we ask for 6.5 days and renew a day before. */
const CHANNEL_DAYS = 6.5
const RENEW_BEFORE_MS = 24 * 3600_000

const WRITABLE_TYPES = new Set(['text', 'textarea', 'email', 'phone', 'picklist', 'website', 'integer', 'double', 'currency', 'date', 'datetime', 'boolean', 'multiselectpicklist', 'bigint', 'autonumber'])

export function leadFieldsFromMeta(fields: ZohoField[]): NonNullable<ZohoMeta['lead_fields']> {
  return fields
    .filter((f) => !f.read_only && WRITABLE_TYPES.has(f.data_type) && f.data_type !== 'autonumber')
    .map((f) => ({ api_name: f.api_name, label: f.display_label, type: f.data_type, mandatory: !!f.system_mandatory }))
}

export function dealStagesFromMeta(fields: ZohoField[]): string[] {
  const stage = fields.find((f) => f.api_name === 'Stage')
  return (stage?.pick_list_values ?? []).filter((v) => v.type !== 'unused' && v.actual_value !== '-None-').map((v) => v.actual_value)
}

/** Refreshes the cached field metadata (3 credits). */
export async function refreshMeta(connectionId: string): Promise<ZohoMeta> {
  const client = await ZohoClient.forConnection(connectionId)
  const [leads, contacts, deals] = await Promise.all([client.fields('Leads'), client.fields('Contacts'), client.fields('Deals')])
  const row = await prisma.zoho_connections.findUniqueOrThrow({ where: { id: connectionId }, select: { meta: true } })
  const meta: ZohoMeta = {
    ...((row.meta as ZohoMeta) ?? {}),
    lead_fields: leadFieldsFromMeta(leads),
    contact_fields: contacts.map((f) => f.api_name),
    deal_stages: dealStagesFromMeta(deals),
    fields_at: new Date().toISOString(),
  }
  await prisma.zoho_connections.update({ where: { id: connectionId }, data: { meta: meta as Prisma.InputJsonValue, updated_at: new Date() } })
  return meta
}

/**
 * OAuth callback: tokens at the user's data center (`accounts-server` from
 * the callback, `api_domain` from the token response), org and user names,
 * field metadata and, when Zoho → Whasalia is on, the Watch channel.
 * Reconnecting keeps the settings; another Zoho org starts the links over.
 */
export async function completeZohoConnect(input: { workspaceId: string; userId: string; code: string; accountsServer: string; location: string | null }) {
  const accounts = trustedAccountsServer(input.accountsServer)
  if (!accounts) throw new ZohoApiError('untrusted_accounts_server', 400)
  const tokens = await exchangeCode(input.code, accounts)
  const apiDomain = trustedApiDomain(tokens.api_domain)
  if (!apiDomain) throw new ZohoApiError('untrusted_api_domain', 400)
  if (!tokens.refresh_token) throw new ZohoApiError('no_refresh_token', 400)

  const previous = await prisma.zoho_connections.findUnique({ where: { workspace_id: input.workspaceId } })
  const data = {
    status: 'active',
    accounts_server: accounts,
    api_domain: apiDomain,
    location: input.location?.slice(0, 10) ?? null,
    refresh_token: encrypt(tokens.refresh_token),
    access_token: encrypt(tokens.access_token),
    token_expires_at: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
    last_error: null,
    connected_by: input.userId,
    updated_at: new Date(),
  }
  const conn = await prisma.zoho_connections.upsert({
    where: { workspace_id: input.workspaceId },
    create: { workspace_id: input.workspaceId, ...data },
    update: data,
    select: { id: true },
  })
  // The old refresh token is useless now; revoke it so it can't linger.
  if (previous) {
    try {
      await revokeRefreshToken(previous.accounts_server, decrypt(previous.refresh_token))
    } catch {
      // best effort
    }
  }

  const client = await ZohoClient.forConnection(conn.id)
  const [org, user] = await Promise.all([client.org().catch(() => ({ id: null, name: null })), client.currentUser().catch(() => ({ name: null, email: null }))])
  if (previous?.org_id && org.id && previous.org_id !== org.id) {
    await prisma.zoho_links.deleteMany({ where: { workspace_id: input.workspaceId } })
  }
  await prisma.zoho_connections.update({ where: { id: conn.id }, data: { org_id: org.id, org_name: org.name, user_name: user.name, user_email: user.email } })
  await refreshMeta(conn.id).catch((e) => console.error('[zoho] fields metadata failed:', message(e)))
  await ensureWatch(conn.id).catch((e) => console.error('[zoho] watch setup failed:', message(e)))
  return conn.id
}

/** Stops the channel, revokes the refresh token and forgets the connection, its links and queue. Whasalia data stays. */
export async function disconnectZoho(workspaceId: string) {
  const c = await prisma.zoho_connections.findUnique({ where: { workspace_id: workspaceId } })
  if (!c) return false
  if (c.channel_id && c.status === 'active') await (await ZohoClient.forConnection(c.id)).unwatch(c.channel_id).catch(() => {})
  try {
    await revokeRefreshToken(c.accounts_server, decrypt(c.refresh_token))
  } catch {
    // best effort
  }
  await prisma.$transaction([
    prisma.zoho_queue.deleteMany({ where: { workspace_id: workspaceId } }),
    prisma.zoho_links.deleteMany({ where: { workspace_id: workspaceId } }),
    prisma.zoho_connections.delete({ where: { id: c.id } }),
  ])
  return true
}

function newChannelId(): string {
  // Zoho wants a long; keep it within JS safe integers.
  return String(Date.now() * 1000 + crypto.randomInt(1000))
}

/**
 * Keeps the Watch channel in line with the direction: created when Zoho →
 * Whasalia is on, renewed a day before it expires, removed when off.
 */
export async function ensureWatch(connectionId: string, now = Date.now()) {
  const c = await prisma.zoho_connections.findUniqueOrThrow({ where: { id: connectionId } })
  if (c.status !== 'active') return
  const settings = normalizeSettings(c.settings)
  const client = await ZohoClient.forConnection(c.id)
  if (!receivesFromZoho(settings.direction) || !notificationsSupported()) {
    if (c.channel_id && c.channel_expires_at && new Date(c.channel_expires_at).getTime() > now) await client.unwatch(c.channel_id).catch(() => {})
    if (c.channel_expires_at) await prisma.zoho_connections.update({ where: { id: c.id }, data: { channel_expires_at: null } })
    return
  }
  const live = c.channel_id && c.channel_token && c.channel_expires_at && new Date(c.channel_expires_at).getTime() > now
  if (live && new Date(c.channel_expires_at!).getTime() - now > RENEW_BEFORE_MS) return
  const channelId = c.channel_id ?? newChannelId()
  const token = c.channel_token ?? crypto.randomBytes(24).toString('base64url')
  const expiry = new Date(now + CHANNEL_DAYS * 86400_000)
  const w = { channelId, token, notifyUrl: zohoNotifyUrl(), expiry, events: WATCH_EVENTS }
  if (live) {
    try {
      await client.watch('PUT', w)
    } catch {
      await client.watch('POST', w)
    }
  } else {
    await client.watch('POST', w)
  }
  await prisma.zoho_connections.update({ where: { id: c.id }, data: { channel_id: channelId, channel_token: token, channel_expires_at: expiry, updated_at: new Date() } })
}

export async function saveSettings(workspaceId: string, raw: unknown): Promise<ZohoSettings | null> {
  const c = await prisma.zoho_connections.findUnique({ where: { workspace_id: workspaceId }, select: { id: true, settings: true } })
  if (!c) return null
  const current = normalizeSettings(c.settings)
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const next = normalizeSettings({ ...current, ...r })
  const daily = Number(r.daily_credits ?? (c.settings as Record<string, unknown>)?.daily_credits)
  const stored = { ...next, daily_credits: Number.isFinite(daily) && daily >= 500 ? Math.min(Math.round(daily), 10_000_000) : undefined }
  await prisma.zoho_connections.update({ where: { id: c.id }, data: { settings: stored as unknown as Prisma.InputJsonValue, updated_at: new Date() } })
  if (current.direction !== next.direction) await ensureWatch(c.id).catch((e) => console.error('[zoho] watch update failed:', message(e)))
  return next
}
