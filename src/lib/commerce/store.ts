import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/db/prisma'
import { tenantDb } from '@/lib/db/tenant'
import type { Workspace } from '@/lib/workspace/types'
import { IntegrationError, normalizeBaseUrl } from './net'
import { openSecrets, sealSecrets } from './secrets'
import { storeAdapter } from './sync'
import { odooClient } from './adapters/odoo'
import { nubefactConfig, testNubefact } from './nubefact'
import { PROVIDER_FIELDS, STORE_PROVIDERS, type BusinessProvider, type StoreProvider } from './types'

// Connecting / disconnecting a business integration, and its public view
// (never the secrets).

export interface IntegrationView {
  provider: BusinessProvider
  status: string
  config: Record<string, unknown>
  /** Secret fields that have a value (shown as "saved"). */
  secrets_set: string[]
  last_products_sync_at: string | null
  last_orders_sync_at: string | null
  last_result: unknown
  last_error: string | null
  syncing: boolean
  created_at: string
}

/** Config fields kept in clear (not secret) plus the provider's own settings. */
const EXTRA_CONFIG: Partial<Record<BusinessProvider, string[]>> = {
  nubefact: ['next_boleta', 'next_factura', 'igv', 'igv_percent', 'auth_style'],
}

function view(row: Awaited<ReturnType<typeof prisma.business_integrations.findFirstOrThrow>>): IntegrationView {
  const provider = row.provider as BusinessProvider
  const secrets = openSecrets(row.secrets)
  return {
    provider,
    status: row.status,
    config: row.config as Record<string, unknown>,
    secrets_set: PROVIDER_FIELDS[provider].filter((f) => f.secret && secrets[f.key]).map((f) => f.key),
    last_products_sync_at: row.last_products_sync_at,
    last_orders_sync_at: row.last_orders_sync_at,
    last_result: row.last_result,
    last_error: row.last_error,
    syncing: !!row.syncing_since && Date.now() - new Date(row.syncing_since).getTime() < 30 * 60_000,
    created_at: row.created_at,
  }
}

export async function listIntegrations(workspaceId: string): Promise<IntegrationView[]> {
  const rows = await prisma.business_integrations.findMany({ where: { workspace_id: workspaceId }, orderBy: { created_at: 'asc' } })
  return rows.map(view)
}

export type ConnectResult = { ok: true; integration: IntegrationView; name: string | null } | { ok: false; error: string; message?: string; field?: string }

/**
 * Saves the provider's fields (an empty secret keeps the saved one), checks
 * them against the provider and stores them. Nothing is saved when the
 * check fails.
 */
export async function connectIntegration(ws: Workspace, provider: BusinessProvider, values: Record<string, unknown>, userId: string): Promise<ConnectResult> {
  const current = await prisma.business_integrations.findFirst({ where: { workspace_id: ws.id, provider } })
  const oldSecrets = current ? openSecrets(current.secrets) : {}
  const config: Record<string, unknown> = { ...((current?.config as Record<string, unknown>) ?? {}) }
  const secrets: Record<string, string> = { ...oldSecrets }

  for (const f of PROVIDER_FIELDS[provider]) {
    const raw = values[f.key]
    const v = typeof raw === 'string' ? raw.trim() : ''
    if (f.secret) {
      if (v) secrets[f.key] = v.slice(0, 500)
      if (!secrets[f.key] && !f.optional) return { ok: false, error: 'required', field: f.key }
    } else {
      if (!v && !f.optional) return { ok: false, error: 'required', field: f.key }
      config[f.key] = v ? v.slice(0, 300) : null
    }
    if (f.url && (f.secret ? secrets[f.key] : config[f.key])) {
      try {
        const n = normalizeBaseUrl(f.secret ? secrets[f.key] : config[f.key])
        if (f.secret) secrets[f.key] = n
        else config[f.key] = n
      } catch (err) {
        return { ok: false, error: 'invalid_url', field: f.key, message: err instanceof Error ? err.message : undefined }
      }
    }
  }
  for (const k of EXTRA_CONFIG[provider] ?? []) if (k in values) config[k] = values[k]

  if (provider === 'nubefact') {
    const c = nubefactConfig(config)
    if (!/^B[A-Z0-9]{3}$/.test(c.serie_boleta)) return { ok: false, error: 'bad_serie', field: 'serie_boleta' }
    if (!/^F[A-Z0-9]{3}$/.test(c.serie_factura)) return { ok: false, error: 'bad_serie', field: 'serie_factura' }
    Object.assign(config, { serie_boleta: c.serie_boleta, serie_factura: c.serie_factura, next_boleta: c.next_boleta, next_factura: c.next_factura, igv: c.igv, igv_percent: c.igv_percent })
  }

  let name: string | null = null
  try {
    if ((STORE_PROVIDERS as readonly string[]).includes(provider)) name = (await storeAdapter(provider as StoreProvider, config, secrets).test()).name
    else if (provider === 'odoo') name = (await odooClient(config, secrets).test()).name
    else if (provider === 'nubefact') {
      // Moving off the saved route/token clears the learned header form.
      if (oldSecrets.route !== secrets.route || oldSecrets.token !== secrets.token) delete config.auth_style
      await testNubefact(current?.id ?? '00000000-0000-0000-0000-000000000000', secrets.route, secrets.token)
    }
  } catch (err) {
    if (err instanceof IntegrationError) return { ok: false, error: err.code, message: err.message }
    console.error(`[commerce] ${provider} test failed:`, err)
    return { ok: false, error: 'provider', message: 'Unexpected error' }
  }

  const data = { config: config as Prisma.InputJsonValue, secrets: sealSecrets(secrets), status: 'active', last_error: null, updated_at: new Date() }
  const row = await prisma.business_integrations.upsert({
    where: { workspace_id_provider: { workspace_id: ws.id, provider } },
    create: { workspace_id: ws.id, provider, connected_by: userId, ...data },
    update: data,
  })
  return { ok: true, integration: view(row), name }
}

/** Removes the connection. Imported products and orders stay (products keep their store link). */
export async function disconnectIntegration(workspaceId: string, provider: BusinessProvider): Promise<boolean> {
  const { count } = await prisma.business_integrations.deleteMany({ where: { workspace_id: workspaceId, provider } })
  return count > 0
}

/** Pauses or resumes the automatic syncs. */
export async function setIntegrationPaused(workspaceId: string, provider: BusinessProvider, paused: boolean) {
  await prisma.business_integrations.updateMany({ where: { workspace_id: workspaceId, provider }, data: { status: paused ? 'paused' : 'active', updated_at: new Date() } })
}

export async function integrationRow(workspaceId: string, provider: BusinessProvider) {
  return prisma.business_integrations.findFirst({ where: { workspace_id: workspaceId, provider } })
}

/** Sends a Whasalia order to Odoo as a quotation (once). */
export async function exportOrderToOdoo(ws: Workspace, orderId: string): Promise<{ ok: true; odoo_order_id: string; name: string | null; url: string } | { ok: false; error: string; message?: string }> {
  const row = await integrationRow(ws.id, 'odoo')
  if (!row || row.status === 'paused') return { ok: false, error: 'not_connected' }
  const db = tenantDb(ws.id)
  const order = await db.orders.findFirst({
    where: { id: orderId },
    select: {
      id: true,
      number: true,
      odoo_order_id: true,
      customer_name: true,
      customer_phone: true,
      customer_email: true,
      customer_document: true,
      notes: true,
      delivery_fee: true,
      discount: true,
      order_items: { select: { name: true, variant_name: true, quantity: true, unit_price: true, products: { select: { external_source: true, external_id: true } } }, orderBy: { sort_order: 'asc' } },
    },
  })
  if (!order) return { ok: false, error: 'order_not_found' }
  const client = odooClient(row.config as Record<string, unknown>, openSecrets(row.secrets))
  if (order.odoo_order_id) return { ok: true, odoo_order_id: order.odoo_order_id, name: null, url: client.orderUrl(Number(order.odoo_order_id)) }
  try {
    const partnerId = await client.partner({ name: order.customer_name ?? '', phone: order.customer_phone, email: order.customer_email, vat: order.customer_document })
    const lines = order.order_items.map((i) => ({
      productId: i.products?.external_source === 'odoo' && i.products.external_id ? Number(i.products.external_id) : null,
      name: i.variant_name ? `${i.name} (${i.variant_name})` : i.name,
      quantity: i.quantity,
      unitPrice: Number(i.unit_price),
    }))
    if (Number(order.delivery_fee) > 0) lines.push({ productId: null, name: 'Delivery', quantity: 1, unitPrice: Number(order.delivery_fee) })
    if (Number(order.discount) > 0) lines.push({ productId: null, name: 'Descuento', quantity: 1, unitPrice: -Number(order.discount) })
    const q = await client.createQuotation({ partnerId, reference: `Whasalia #${order.number}`, note: order.notes, lines })
    await db.orders.updateMany({ where: { id: order.id, odoo_order_id: null }, data: { odoo_order_id: String(q.id) } })
    return { ok: true, odoo_order_id: String(q.id), name: q.name, url: client.orderUrl(q.id) }
  } catch (err) {
    if (err instanceof IntegrationError) return { ok: false, error: err.code, message: err.message }
    throw err
  }
}
