import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/db/prisma'
import { safeEqual } from '@/lib/integrations/google/state'
import { ZohoApiError, ZohoClient } from './api'
import { ensureWatch, type ZohoMeta } from './connection'
import {
  BACKFILL_SHARE, backoffMs, FREE_DAILY_CREDITS, MAX_ATTEMPTS, normalizeSettings, parseNotification, receivesFromZoho, sendsToZoho,
} from './model'
import { applyContactRecords, applyInbound, contactReadFields } from './pull'
import { pushContacts, pushDeal, pushNote, type PushContext } from './push'

// The Zoho queue: outbound changes (filled by the database triggers of
// migration 57) and inbound notifications, processed per workspace with
// retries (exponential backoff), within the day's API credits, plus the
// resumable "Sincronizar todo" backfill and the cron.

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** Per run: items taken from the queue and time spent. */
const RUN_ITEMS = 300
const RUN_MS = 50_000
const LOCK_MS = 10 * 60_000

export interface Stats {
  contacts?: number
  deals?: number
  notes?: number
  inbound?: number
  errors?: number
}

export interface Backfill {
  phase: 'contacts' | 'deals' | 'pull_Leads' | 'pull_Contacts' | 'done'
  cursor: string | null
  page: number
  started_at: string
  done_at?: string | null
  enqueued?: number
  pulled?: number
}

export function dailyCredits(settings: unknown): number {
  const n = Number((settings as Record<string, unknown> | null)?.daily_credits)
  return Number.isFinite(n) && n >= 500 ? n : FREE_DAILY_CREDITS
}

function creditsToday(c: { credits_day: string | Date | null; credits_used: number }): number {
  if (!c.credits_day) return 0
  const day = typeof c.credits_day === 'string' ? c.credits_day.slice(0, 10) : c.credits_day.toISOString().slice(0, 10)
  return day === new Date().toISOString().slice(0, 10) ? c.credits_used : 0
}

function nextUtcMidnight(): Date {
  const d = new Date()
  d.setUTCHours(24, 5, 0, 0)
  return d
}

async function pushError(connectionId: string, entry: { kind: string; ref: string; message: string }) {
  const c = await prisma.zoho_connections.findUnique({ where: { id: connectionId }, select: { last_errors: true } })
  const list = Array.isArray(c?.last_errors) ? (c!.last_errors as unknown[]) : []
  const next = [{ at: new Date().toISOString(), ...entry, message: entry.message.slice(0, 300) }, ...list].slice(0, 10)
  await prisma.zoho_connections.update({ where: { id: connectionId }, data: { last_errors: next as Prisma.InputJsonValue, last_error: entry.message.slice(0, 300) } })
}

/** Starts (or restarts) "Sincronizar todo". */
export async function startBackfill(workspaceId: string): Promise<Backfill | null> {
  const c = await prisma.zoho_connections.findUnique({ where: { workspace_id: workspaceId }, select: { id: true, settings: true } })
  if (!c) return null
  const s = normalizeSettings(c.settings)
  const b: Backfill = { phase: sendsToZoho(s.direction) ? 'contacts' : 'pull_Leads', cursor: null, page: 1, started_at: new Date().toISOString(), done_at: null, enqueued: 0, pulled: 0 }
  await prisma.zoho_connections.update({ where: { id: c.id }, data: { backfill: b as unknown as Prisma.InputJsonValue, updated_at: new Date() } })
  return b
}

/**
 * One backfill step: enqueue the next 100 contacts (then deals) when the
 * queue is short, or read the next page of Zoho Leads/Contacts. Stops for
 * the day at 80% of the credits so live changes keep flowing; resumes on
 * the next run from the saved cursor.
 */
async function backfillStep(ctx: PushContext, b: Backfill, creditsLeft: number): Promise<Backfill> {
  const s = ctx.settings
  const next = { ...b }
  const advance = (from: Backfill['phase']): Backfill['phase'] => {
    const order: Backfill['phase'][] = ['contacts', 'deals', 'pull_Leads', 'pull_Contacts', 'done']
    let i = order.indexOf(from) + 1
    while (order[i] !== 'done' && ((order[i].startsWith('pull') && !receivesFromZoho(s.direction)) || (!order[i].startsWith('pull') && !sendsToZoho(s.direction)))) i++
    return order[i]
  }
  if (next.phase === 'contacts' || next.phase === 'deals') {
    const pending = await prisma.zoho_queue.count({ where: { workspace_id: ctx.workspaceId, status: 'pending' } })
    if (pending >= 100) return next
    const kind = next.phase === 'contacts' ? 'contact' : 'deal'
    const rows =
      kind === 'contact'
        ? await prisma.contacts.findMany({ where: { workspace_id: ctx.workspaceId, ...(next.cursor ? { id: { gt: next.cursor } } : {}) }, orderBy: { id: 'asc' }, take: 100, select: { id: true } })
        : await prisma.deals.findMany({ where: { workspace_id: ctx.workspaceId, ...(next.cursor ? { id: { gt: next.cursor } } : {}) }, orderBy: { id: 'asc' }, take: 100, select: { id: true } })
    for (const r of rows) await prisma.$executeRaw`SELECT public.zoho_enqueue(${ctx.workspaceId}::uuid, ${kind}, ${r.id})`
    next.enqueued = (next.enqueued ?? 0) + rows.length
    if (rows.length < 100) {
      next.phase = advance(next.phase)
      next.cursor = null
      next.page = 1
    } else next.cursor = rows[rows.length - 1].id
  } else if (next.phase === 'pull_Leads' || next.phase === 'pull_Contacts') {
    if (creditsLeft < 5) return next
    const mod = next.phase === 'pull_Leads' ? 'Leads' : 'Contacts'
    const page = await ctx.client.list(mod, contactReadFields(s.field_map), next.page)
    next.pulled = (next.pulled ?? 0) + (await applyContactRecords(ctx.workspaceId, s, mod, page.data))
    if (page.more) next.page++
    else {
      next.phase = advance(next.phase)
      next.page = 1
    }
  }
  if (next.phase === 'done') next.done_at = new Date().toISOString()
  return next
}

/**
 * Drains the workspace's queue (one runner at a time). Contacts go in
 * batches of 100; then deals, notes and notifications one by one. A rate
 * limit or the day's credits running out pause the connection without
 * counting as a failed attempt.
 */
export async function processWorkspace(workspaceId: string): Promise<{ processed: number; failed: number; skipped?: string }> {
  const lock = await prisma.zoho_connections.updateMany({
    where: { workspace_id: workspaceId, status: 'active', OR: [{ processing_since: null }, { processing_since: { lt: new Date(Date.now() - LOCK_MS) } }] },
    data: { processing_since: new Date() },
  })
  if (!lock.count) return { processed: 0, failed: 0, skipped: 'busy_or_inactive' }
  const conn = await prisma.zoho_connections.findUniqueOrThrow({ where: { workspace_id: workspaceId } })
  let processed = 0
  let failed = 0
  const stats: Stats = { ...((conn.stats as Stats) ?? {}) }
  try {
    if (conn.paused_until && new Date(conn.paused_until).getTime() > Date.now()) return { processed, failed, skipped: 'paused' }
    const ws = await prisma.workspaces.findUnique({ where: { id: workspaceId }, select: { locale: true, timezone: true } })
    const ctx: PushContext = {
      workspaceId,
      connectionId: conn.id,
      client: new ZohoClient(conn),
      settings: normalizeSettings(conn.settings),
      meta: (conn.meta as ZohoMeta) ?? {},
      locale: ws?.locale ?? 'es',
      timeZone: ws?.timezone ?? 'America/Lima',
      connectedBy: conn.connected_by,
    }
    const budget = dailyCredits(conn.settings)
    const started = Date.now()
    const left = async () => {
      const c = await prisma.zoho_connections.findUniqueOrThrow({ where: { id: conn.id }, select: { credits_day: true, credits_used: true } })
      return budget - creditsToday(c)
    }

    if (conn.backfill && (conn.backfill as unknown as Backfill).phase !== 'done') {
      const l = await left()
      if (l > budget * (1 - BACKFILL_SHARE)) {
        const b = await backfillStep(ctx, conn.backfill as unknown as Backfill, l)
        await prisma.zoho_connections.update({ where: { id: conn.id }, data: { backfill: b as unknown as Prisma.InputJsonValue } })
      }
    }

    const items = await prisma.zoho_queue.findMany({
      where: { workspace_id: workspaceId, status: 'pending', next_attempt_at: { lte: new Date() } },
      orderBy: { created_at: 'asc' },
      take: RUN_ITEMS,
    })
    const finish = async (item: (typeof items)[number], error: string | null) => {
      if (error === null) {
        await prisma.zoho_queue.delete({ where: { id: item.id } }).catch(() => {})
        processed++
        return
      }
      const attempts = item.attempts + 1
      const dead = attempts >= MAX_ATTEMPTS
      await prisma.zoho_queue.update({
        where: { id: item.id },
        data: { attempts, status: dead ? 'failed' : 'pending', next_attempt_at: new Date(Date.now() + backoffMs(attempts)), last_error: error.slice(0, 300), updated_at: new Date() },
      }).catch(async () => {
        // A newer pending row for the same item exists: this one can go.
        await prisma.zoho_queue.delete({ where: { id: item.id } }).catch(() => {})
      })
      failed++
      stats.errors = (stats.errors ?? 0) + 1
      await pushError(conn.id, { kind: item.kind, ref: item.ref_id, message: error })
    }

    const out = sendsToZoho(ctx.settings.direction)
    const contacts = items.filter((i) => i.kind === 'contact')
    for (let i = 0; i < contacts.length; i += 100) {
      if ((await left()) <= 0) throw new ZohoApiError('daily_credits', 429, 'LIMIT_REACHED')
      const chunk = contacts.slice(i, i + 100)
      if (!out) {
        for (const it of chunk) await finish(it, null)
        continue
      }
      try {
        const results = await pushContacts(ctx, chunk.map((c) => c.ref_id))
        for (const it of chunk) {
          const e = results.get(it.ref_id) ?? null
          if (!e) stats.contacts = (stats.contacts ?? 0) + 1
          await finish(it, e)
        }
      } catch (err) {
        if (err instanceof ZohoApiError && (err.rateLimited || err.invalidGrant)) throw err
        for (const it of chunk) await finish(it, message(err))
      }
    }
    for (const it of items.filter((i) => i.kind !== 'contact')) {
      if (Date.now() - started > RUN_MS) break
      if ((await left()) <= 0) throw new ZohoApiError('daily_credits', 429, 'LIMIT_REACHED')
      try {
        let e: string | null = null
        if (it.kind === 'deal') {
          if (out) e = await pushDeal(ctx, it.ref_id)
          if (!e && out) stats.deals = (stats.deals ?? 0) + 1
        } else if (it.kind === 'note') {
          if (out) e = await pushNote(ctx, it.ref_id)
          if (!e && out) stats.notes = (stats.notes ?? 0) + 1
        } else if (it.kind === 'inbound' && receivesFromZoho(ctx.settings.direction)) {
          stats.inbound = (stats.inbound ?? 0) + (await applyInbound(ctx.client, workspaceId, ctx.settings, [it.ref_id]))
        }
        await finish(it, e)
      } catch (err) {
        if (err instanceof ZohoApiError && (err.rateLimited || err.invalidGrant)) throw err
        await finish(it, message(err))
      }
    }
    await prisma.zoho_connections.update({ where: { id: conn.id }, data: { last_sync_at: new Date(), stats: stats as Prisma.InputJsonValue, ...(failed ? {} : { last_error: null }) } })
    return { processed, failed }
  } catch (err) {
    if (err instanceof ZohoApiError && err.rateLimited) {
      // Credits of the day spent → tomorrow; too many calls at once → a minute.
      const until = err.code === 'LIMIT_REACHED' || err.message === 'daily_credits' ? nextUtcMidnight() : new Date(Date.now() + 60_000)
      await prisma.zoho_connections.update({ where: { id: conn.id }, data: { paused_until: until, last_error: 'rate_limited', stats: stats as Prisma.InputJsonValue } })
      return { processed, failed, skipped: 'rate_limited' }
    }
    if (err instanceof ZohoApiError && err.invalidGrant) return { processed, failed, skipped: 'invalid_token' }
    await prisma.zoho_connections.update({ where: { id: conn.id }, data: { last_error: message(err).slice(0, 300), stats: stats as Prisma.InputJsonValue } }).catch(() => {})
    throw err
  } finally {
    await prisma.zoho_connections.updateMany({ where: { id: conn.id }, data: { processing_since: null } })
  }
}

/**
 * A Zoho notification. The channel id names the connection and the token
 * set when the channel was created must match (Zoho sends it back):
 * https://www.zoho.com/crm/developer/docs/api/v8/notifications/enable.html
 */
export async function handleNotification(body: unknown): Promise<{ ok: boolean; workspaceId?: string; reason?: string }> {
  const n = parseNotification(body)
  if (!n) return { ok: false, reason: 'payload' }
  const c = await prisma.zoho_connections.findUnique({ where: { channel_id: n.channel_id }, select: { workspace_id: true, channel_token: true, status: true, settings: true } })
  if (!c || !safeEqual(n.token, c.channel_token)) return { ok: false, reason: 'token' }
  if (c.status !== 'active' || !receivesFromZoho(normalizeSettings(c.settings).direction)) return { ok: true, workspaceId: c.workspace_id, reason: 'ignored' }
  if (!['Leads', 'Contacts', 'Deals'].includes(n.module)) return { ok: true, workspaceId: c.workspace_id, reason: 'module' }
  const del = n.operation === 'delete'
  for (const id of n.ids.slice(0, 500)) {
    const ref = `${n.module}:${id}${del ? ':delete' : ''}`
    await prisma.$executeRaw`SELECT public.zoho_enqueue(${c.workspace_id}::uuid, 'inbound', ${ref})`
  }
  return { ok: true, workspaceId: c.workspace_id }
}

/** Cron: renew Watch channels, then drain every active connection's queue (and backfill). */
export async function runZohoCron() {
  const connections = await prisma.zoho_connections.findMany({ where: { status: 'active' }, select: { id: true, workspace_id: true } })
  let processed = 0
  for (const c of connections) {
    await ensureWatch(c.id).catch(async (e) => {
      if (e instanceof ZohoApiError && e.rateLimited) return
      await pushError(c.id, { kind: 'watch', ref: '', message: message(e) }).catch(() => {})
    })
    try {
      processed += (await processWorkspace(c.workspace_id)).processed
    } catch (e) {
      console.error('[zoho] queue failed:', message(e))
    }
  }
  // Old failed rows don't pile up forever.
  await prisma.zoho_queue.deleteMany({ where: { status: 'failed', updated_at: { lt: new Date(Date.now() - 30 * 86400_000) } } })
  return { connections: connections.length, processed }
}

/** Card status: the connection (no tokens), settings, metadata, queue and credits. */
export async function zohoStatus(workspaceId: string) {
  const c = await prisma.zoho_connections.findUnique({ where: { workspace_id: workspaceId } })
  if (!c) return null
  const [pending, failedItems] = await Promise.all([
    prisma.zoho_queue.count({ where: { workspace_id: workspaceId, status: 'pending' } }),
    prisma.zoho_queue.count({ where: { workspace_id: workspaceId, status: 'failed' } }),
  ])
  return {
    status: c.status,
    accounts_server: c.accounts_server,
    org_name: c.org_name,
    user_name: c.user_name,
    user_email: c.user_email,
    settings: normalizeSettings(c.settings),
    daily_credits: dailyCredits(c.settings),
    meta: c.meta as ZohoMeta,
    notifications_until: c.channel_expires_at,
    backfill: c.backfill as unknown as Backfill | null,
    stats: (c.stats as Stats) ?? {},
    last_errors: c.last_errors,
    last_error: c.last_error,
    last_sync_at: c.last_sync_at,
    credits_used: creditsToday(c),
    paused_until: c.paused_until && new Date(c.paused_until).getTime() > Date.now() ? c.paused_until : null,
    pending,
    failed: failedItems,
    created_at: c.created_at,
  }
}

/** Retries the items that ran out of attempts. */
export async function retryFailed(workspaceId: string) {
  const rows = await prisma.zoho_queue.findMany({ where: { workspace_id: workspaceId, status: 'failed' }, select: { id: true, kind: true, ref_id: true } })
  for (const r of rows) {
    await prisma.zoho_queue.delete({ where: { id: r.id } })
    await prisma.$executeRaw`SELECT public.zoho_enqueue(${workspaceId}::uuid, ${r.kind}, ${r.ref_id})`
  }
  await prisma.zoho_connections.updateMany({ where: { workspace_id: workspaceId }, data: { paused_until: null } })
  return rows.length
}
