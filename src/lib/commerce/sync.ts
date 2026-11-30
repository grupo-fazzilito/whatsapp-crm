import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/db/prisma'
import { tenantDb } from '@/lib/db/tenant'
import { findContactsByPhone } from '@/lib/public-api/contacts'
import type { Workspace } from '@/lib/workspace/types'
import { IntegrationError } from './net'
import { openSecrets } from './secrets'
import { wooAdapter } from './adapters/woocommerce'
import { vtexAdapter } from './adapters/vtex'
import { prestaAdapter } from './adapters/prestashop'
import { odooClient } from './adapters/odoo'
import type { StoreAdapter } from './adapters/types'
import { MAX_ORDERS_PER_SYNC, MAX_PRODUCTS_PER_SYNC, PROVIDER_CAPS, STORE_PROVIDERS, type BusinessProvider, type ExternalOrder, type ExternalProduct, type StoreProvider, type SyncResult } from './types'
import { storePhone } from './phone'

// Pulls products and orders from the business's store / Odoo into Whasalia.
// Products are matched by (external_source, external_id); products the
// store no longer has are turned off. Imported orders never message the
// customer: they are a record for the team and the AI.

type IntegrationRow = Awaited<ReturnType<typeof prisma.business_integrations.findFirstOrThrow>>

const LOCK_MS = 30 * 60_000
export const ORDERS_EVERY_MS = 15 * 60_000
export const PRODUCTS_EVERY_MS = 6 * 60 * 60_000

function productSource(row: IntegrationRow): { products: () => AsyncGenerator<ExternalProduct[]> } {
  const config = (row.config ?? {}) as Record<string, unknown>
  const secrets = openSecrets(row.secrets)
  if (row.provider === 'odoo') return odooClient(config, secrets)
  return storeAdapter(row.provider as StoreProvider, config, secrets)
}

export function storeAdapter(provider: StoreProvider, config: Record<string, unknown>, secrets: Record<string, string>): StoreAdapter {
  if (provider === 'woocommerce') return wooAdapter(config, secrets)
  if (provider === 'vtex') return vtexAdapter(config, secrets)
  return prestaAdapter(config, secrets)
}

/** Takes the integration for one sync; false when another sync holds it. */
async function lock(id: string): Promise<boolean> {
  const { count } = await prisma.business_integrations.updateMany({
    where: { id, OR: [{ syncing_since: null }, { syncing_since: { lt: new Date(Date.now() - LOCK_MS) } }] },
    data: { syncing_since: new Date() },
  })
  return count > 0
}

async function finish(id: string, data: Prisma.business_integrationsUpdateInput) {
  await prisma.business_integrations.updateMany({ where: { id }, data: { ...data, syncing_since: null, updated_at: new Date() } as Prisma.business_integrationsUpdateManyMutationInput })
}

function failure(err: unknown): { status: 'error' | 'active'; message: string } {
  const message = (err instanceof Error ? err.message : String(err)).slice(0, 500)
  // Bad credentials stop the automatic syncs until someone fixes them.
  return { status: err instanceof IntegrationError && err.code === 'auth' ? 'error' : 'active', message }
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Saves one page of products. */
async function upsertProducts(ws: Workspace, provider: string, page: ExternalProduct[], runStart: Date, stats: SyncResult) {
  const db = tenantDb(ws.id)
  const ids = page.map((p) => p.externalId)
  const existing = await db.products.findMany({ where: { external_source: provider, external_id: { in: ids } }, select: { id: true, external_id: true } })
  const byExt = new Map(existing.map((e) => [e.external_id!, e.id]))
  for (const p of page) {
    const data = {
      name: p.name.slice(0, 300),
      description: p.description,
      price: p.price !== null ? round2(p.price) : null,
      compare_at_price: p.compareAtPrice !== null ? round2(p.compareAtPrice) : null,
      sku: p.sku?.slice(0, 120) ?? null,
      stock: p.stock,
      track_stock: p.stock !== null,
      images: p.images,
      is_active: p.active,
      currency: p.currency,
      external_url: p.url,
      external_synced_at: runStart,
      external_missing_since: null,
    }
    let productId = byExt.get(p.externalId)
    if (productId) {
      await db.products.updateMany({ where: { id: productId }, data })
      stats.updated++
    } else {
      const created = await db.products.create({ data: { ...data, workspace_id: ws.id, external_source: provider, external_id: p.externalId }, select: { id: true } })
      productId = created.id
      stats.created++
    }
    if (p.variants.length) await upsertVariants(ws.id, productId, p)
  }
}

/** Variants by name: new ones are added, the store's ones updated, the rest turned off. */
async function upsertVariants(workspaceId: string, productId: string, p: ExternalProduct) {
  const db = tenantDb(workspaceId)
  const current = await db.product_variants.findMany({ where: { product_id: productId }, select: { id: true, name: true } })
  const seen = new Set<string>()
  for (const [i, v] of p.variants.entries()) {
    const name = v.name.slice(0, 200)
    const data = { name, sku: v.sku, price: v.price !== null ? round2(v.price) : null, stock: v.stock, is_active: v.active, sort_order: i }
    const match = current.find((c) => c.name === name)
    if (match) {
      seen.add(match.id)
      await db.product_variants.updateMany({ where: { id: match.id }, data })
    } else {
      await db.product_variants.create({ data: { ...data, workspace_id: workspaceId, product_id: productId } })
    }
  }
  const gone = current.filter((c) => !seen.has(c.id) && !p.variants.some((v) => v.name.slice(0, 200) === c.name)).map((c) => c.id)
  if (gone.length) await db.product_variants.updateMany({ where: { id: { in: gone } }, data: { is_active: false } })
}

export async function syncProducts(integrationId: string): Promise<SyncResult | { busy: true }> {
  const row = await prisma.business_integrations.findUniqueOrThrow({ where: { id: integrationId } })
  if (!PROVIDER_CAPS[row.provider as BusinessProvider]?.products) throw new Error('not_supported')
  if (!(await lock(row.id))) return { busy: true }
  const ws = (await prisma.workspaces.findUniqueOrThrow({ where: { id: row.workspace_id } })) as unknown as Workspace
  const runStart = new Date()
  const stats: SyncResult = { created: 0, updated: 0, missing: 0 }
  let total = 0
  try {
    for await (const page of productSource(row).products()) {
      const room = MAX_PRODUCTS_PER_SYNC - total
      const slice = page.slice(0, room)
      await upsertProducts(ws, row.provider, slice, runStart, stats)
      total += slice.length
      if (total >= MAX_PRODUCTS_PER_SYNC) {
        stats.truncated = true
        break
      }
    }
    // Only a full read can tell what the store no longer has.
    if (!stats.truncated) {
      const { count } = await tenantDb(ws.id).products.updateMany({
        where: { external_source: row.provider, OR: [{ external_synced_at: null }, { external_synced_at: { lt: runStart } }], external_missing_since: null },
        data: { external_missing_since: runStart, is_active: false },
      })
      stats.missing = count
    }
    await finish(row.id, { last_products_sync_at: runStart, last_error: null, status: 'active', last_result: { products: stats } as unknown as Prisma.InputJsonValue })
    return stats
  } catch (err) {
    const f = failure(err)
    await finish(row.id, { last_error: f.message, status: f.status })
    throw err
  }
}

/** Finds the contact by phone / email, or creates it. */
async function contactFor(ws: Workspace, o: ExternalOrder): Promise<{ id: string; phone: string | null } | null> {
  const db = tenantDb(ws.id)
  const phone = storePhone(o.customer.phone, ws.country)
  if (phone) {
    const found = await findContactsByPhone(ws.id, phone)
    if (found[0]) return { id: found[0].id as string, phone }
  }
  const email = o.customer.email && !/@ct\.vtex\.com\.br$/i.test(o.customer.email) ? o.customer.email.toLowerCase() : null
  if (!phone && email) {
    const byEmail = await db.contacts.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { id: true } })
    if (byEmail) return { id: byEmail.id, phone: null }
  }
  if (!phone && !email) return null
  const created = await db.contacts.create({
    data: { workspace_id: ws.id, name: o.customer.name ?? phone ?? email, phone, email },
    select: { id: true },
  })
  return { id: created.id, phone }
}

const PAYMENT = (paid: boolean) => (paid ? 'paid' : 'unpaid')

/** Saves one store order (new or changed). Returns 'created' | 'updated' | 'skipped'. */
export async function upsertOrder(ws: Workspace, provider: string, o: ExternalOrder): Promise<'created' | 'updated' | 'skipped'> {
  const db = tenantDb(ws.id)
  const existing = await db.orders.findFirst({ where: { external_source: provider, external_id: o.externalId }, select: { id: true, status: true, payment_status: true } })
  if (existing) {
    const payment = existing.payment_status === 'paid' || o.paid ? 'paid' : existing.payment_status
    if (existing.status === o.status && existing.payment_status === payment) return 'skipped'
    await db.orders.updateMany({
      where: { id: existing.id },
      data: { status: o.status, payment_status: payment, ...(payment === 'paid' && existing.payment_status !== 'paid' ? { paid_at: new Date() } : {}) },
    })
    return 'updated'
  }
  const contact = await contactFor(ws, o)
  const conv = contact
    ? await db.conversations.findFirst({ select: { id: true, channel_id: true }, where: { contact_id: contact.id }, orderBy: { last_message_at: { sort: 'desc', nulls: 'last' } } })
    : null
  const productIds = o.items.map((i) => i.productExternalId).filter((x): x is string => !!x)
  const products = productIds.length
    ? await db.products.findMany({ where: { external_source: provider, external_id: { in: productIds } }, select: { id: true, external_id: true } })
    : []
  const productOf = new Map(products.map((p) => [p.external_id!, p.id]))
  const label = provider === 'woocommerce' ? 'WooCommerce' : provider === 'vtex' ? 'VTEX' : 'PrestaShop'
  const order = await db.orders.create({
    data: {
      workspace_id: ws.id,
      contact_id: contact?.id ?? null,
      conversation_id: conv?.id ?? null,
      channel_id: conv?.channel_id ?? null,
      status: o.status,
      fulfillment: o.address ? 'delivery' : 'pickup',
      customer_name: o.customer.name?.slice(0, 200) ?? null,
      customer_phone: contact?.phone ?? o.customer.phone ?? null,
      customer_email: o.customer.email,
      customer_document: o.customer.document,
      address: o.address?.slice(0, 500) ?? null,
      notes: `${label} #${o.reference}`,
      currency: o.currency ?? ws.currency,
      subtotal: round2(o.subtotal),
      delivery_fee: round2(o.shipping),
      discount: round2(o.discount),
      total: round2(o.total),
      payment_status: PAYMENT(o.paid),
      paid_at: o.paid ? new Date(o.createdAt) : null,
      source: 'external',
      external_source: provider,
      external_id: o.externalId,
      external_url: o.url,
      created_at: new Date(o.createdAt),
      created_by: null,
    },
    select: { id: true },
  })
  if (o.items.length) {
    await db.order_items.createMany({
      data: o.items.map((it, i) => ({
        workspace_id: ws.id,
        order_id: order.id,
        product_id: it.productExternalId ? (productOf.get(it.productExternalId) ?? null) : null,
        name: it.name.slice(0, 300),
        sku: it.sku,
        quantity: Math.min(100_000, it.quantity),
        unit_price: round2(it.unitPrice),
        total: round2(it.total),
        sort_order: i,
      })),
    })
  }
  return 'created'
}

export async function syncOrders(integrationId: string): Promise<SyncResult | { busy: true }> {
  const row = await prisma.business_integrations.findUniqueOrThrow({ where: { id: integrationId } })
  if (!(STORE_PROVIDERS as readonly string[]).includes(row.provider)) throw new Error('not_supported')
  if (!(await lock(row.id))) return { busy: true }
  const ws = (await prisma.workspaces.findUniqueOrThrow({ where: { id: row.workspace_id } })) as unknown as Workspace
  const runStart = new Date()
  const stats: SyncResult = { created: 0, updated: 0, skipped: 0 }
  try {
    const adapter = storeAdapter(row.provider as StoreProvider, (row.config ?? {}) as Record<string, unknown>, openSecrets(row.secrets))
    // Ten minutes of overlap: a late write in the store isn't missed.
    const since = row.last_orders_sync_at ? new Date(new Date(row.last_orders_sync_at).getTime() - 10 * 60_000) : null
    const known = new Map(
      (await tenantDb(ws.id).orders.findMany({ where: { external_source: row.provider, created_at: { gte: new Date(Date.now() - 35 * 86_400_000) } }, select: { external_id: true, status: true } })).map((o) => [o.external_id!, o.status]),
    )
    const orders = await adapter.ordersSince(since, MAX_ORDERS_PER_SYNC, (id, status) => known.get(id) === status)
    for (const o of orders) {
      const r = await upsertOrder(ws, row.provider, o)
      if (r === 'skipped') stats.skipped!++
      else stats[r]++
    }
    stats.truncated = orders.length >= MAX_ORDERS_PER_SYNC
    const prev = (row.last_result ?? {}) as Record<string, unknown>
    // A cut-short run resumes from its last order instead of jumping ahead.
    const nextSince = stats.truncated && orders.length ? new Date(orders[orders.length - 1].createdAt) : runStart
    await finish(row.id, { last_orders_sync_at: nextSince, last_error: null, status: 'active', last_result: { ...prev, orders: stats } as unknown as Prisma.InputJsonValue })
    return stats
  } catch (err) {
    const f = failure(err)
    await finish(row.id, { last_error: f.message, status: f.status })
    throw err
  }
}

/**
 * Cron (every 5 minutes, from /api/automations/cron): orders every 15
 * minutes and products every 6 hours, a few integrations per tick.
 */
export async function runCommerceCron(now = new Date()): Promise<{ products: number; orders: number; failed: number }> {
  const out = { products: 0, orders: 0, failed: 0 }
  const rows = await prisma.business_integrations.findMany({
    where: { status: 'active', provider: { in: [...STORE_PROVIDERS, 'odoo'] }, syncing_since: null },
    orderBy: { updated_at: 'asc' },
    take: 20,
  })
  const started = Date.now()
  for (const row of rows) {
    if (Date.now() - started > 4 * 60_000) break
    const caps = PROVIDER_CAPS[row.provider as BusinessProvider]
    try {
      if (caps.orders && (!row.last_orders_sync_at || now.getTime() - new Date(row.last_orders_sync_at).getTime() >= ORDERS_EVERY_MS)) {
        await syncOrders(row.id)
        out.orders++
      }
      if (caps.products && (!row.last_products_sync_at || now.getTime() - new Date(row.last_products_sync_at).getTime() >= PRODUCTS_EVERY_MS)) {
        await syncProducts(row.id)
        out.products++
      }
    } catch (err) {
      out.failed++
      console.error(`[commerce] ${row.provider} sync for ${row.workspace_id} failed:`, err instanceof Error ? err.message : err)
    }
  }
  return out
}
