import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { tenantDb } from '@/lib/db/tenant'
import { normalizeRaw } from '@/lib/db/compat'
import { sendMessage } from '@/lib/messaging/send'
import { windowState } from '@/lib/automations/followup-rules'
import type { Workspace } from '@/lib/workspace/types'
import { fetchJson, IntegrationError } from './net'
import { openSecrets } from './secrets'
import { nubefactPayload, validateInvoice, type CustomerDocType, type DocType, type IgvMode, type InvoiceInput, type InvoiceIssue } from './nubefact-calc'

// Boletas and facturas through the business's Nubefact account (its own
// RUTA + TOKEN). Numbers are kept here, one counter per series.

type Row = Record<string, unknown>

export interface NubefactConfig {
  serie_boleta: string
  serie_factura: string
  next_boleta: number
  next_factura: number
  igv: IgvMode
  igv_percent: number
  /** Header form that worked: the raw token (manual) or `Token token="…"`. */
  auth_style?: 'raw' | 'token'
}

export function nubefactConfig(raw: unknown): NubefactConfig {
  const c = (raw ?? {}) as Row
  const int = (v: unknown, d: number) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : d)
  return {
    serie_boleta: String(c.serie_boleta ?? 'B001').toUpperCase(),
    serie_factura: String(c.serie_factura ?? 'F001').toUpperCase(),
    next_boleta: int(c.next_boleta, 1),
    next_factura: int(c.next_factura, 1),
    igv: c.igv === 'exonerado' || c.igv === 'inafecto' ? c.igv : 'gravado',
    igv_percent: Number(c.igv_percent) > 0 && Number(c.igv_percent) <= 30 ? Number(c.igv_percent) : 18,
    auth_style: c.auth_style === 'token' ? 'token' : c.auth_style === 'raw' ? 'raw' : undefined,
  }
}

interface NubefactResponse {
  errors?: string
  codigo?: number
  serie?: string
  numero?: number
  enlace?: string
  enlace_del_pdf?: string
  enlace_del_xml?: string
  aceptada_por_sunat?: boolean
  sunat_description?: string
  sunat_responsecode?: string
  sunat_soap_error?: string
  anulado?: boolean
}

/** POST to the business's RUTA; learns which Authorization form its account takes. */
async function post(integrationId: string, route: string, token: string, style: NubefactConfig['auth_style'], body: unknown): Promise<NubefactResponse> {
  const styles: ('raw' | 'token')[] = style ? [style] : ['raw', 'token']
  let last: unknown
  for (const s of styles) {
    try {
      const { data } = await fetchJson<NubefactResponse>(route, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: s === 'raw' ? token : `Token token="${token}"` },
        body: JSON.stringify(body),
        timeoutMs: 40_000,
      })
      if (data?.codigo === 10 && styles.length > 1 && s === 'raw') continue
      if (!style) await setConfig(integrationId, { auth_style: s })
      return data ?? {}
    } catch (err) {
      last = err
      // 400s carry Nubefact's own { errors, codigo } body.
      if (err instanceof IntegrationError && err.status === 400) {
        const m = /HTTP 400: (\{.*\})/.exec(err.message)
        if (m) {
          try {
            return JSON.parse(m[1]) as NubefactResponse
          } catch {}
        }
      }
      if (!(err instanceof IntegrationError && err.code === 'auth')) throw err
    }
  }
  throw last instanceof Error ? last : new IntegrationError('auth', 'Nubefact rejected the token')
}

async function setConfig(id: string, patch: Row) {
  await prisma.$executeRaw`UPDATE public.business_integrations SET config = config || ${JSON.stringify(patch)}::jsonb, updated_at = now() WHERE id = ${id}::uuid`
}

/** Takes the next number of a series (atomic). */
async function reserveNumber(id: string, docType: DocType): Promise<number> {
  const key = docType === 'factura' ? 'next_factura' : 'next_boleta'
  const [row] = normalizeRaw(
    await prisma.$queryRaw<{ n: number }[]>`UPDATE public.business_integrations
      SET config = jsonb_set(config, ARRAY[${key}]::text[], to_jsonb(COALESCE((config->>${key})::int, 1) + 1))
      WHERE id = ${id}::uuid
      RETURNING COALESCE((config->>${key})::int, 2) - 1 AS n`,
  )
  return Number(row?.n ?? 1)
}

function statusOf(r: NubefactResponse): 'accepted' | 'pending' | 'rejected' {
  if (r.aceptada_por_sunat) return 'accepted'
  if ((r.sunat_responsecode && r.sunat_responsecode !== '0') || r.sunat_soap_error) return 'rejected'
  return 'pending'
}

const pdfOf = (r: NubefactResponse) => r.enlace_del_pdf || (r.enlace ? `${r.enlace}.pdf` : null)

export type IssueResult =
  | { ok: true; invoice: { id: string; serie: string; numero: number; status: string; pdf_url: string | null; sunat_description: string | null }; sent: 'sent' | 'window_closed' | 'no_conversation' | 'failed' | 'skipped' }
  | { ok: false; error: 'not_connected' | 'order_not_found' | 'invalid'; issues?: InvoiceIssue[] }
  | { ok: false; error: 'nubefact'; message: string }

export interface IssueInput {
  workspace: Workspace
  orderId: string
  userId: string
  docType: DocType
  customer: { docType: CustomerDocType; docNumber: string | null; name: string; address: string | null; email: string | null }
  sendToCustomer: boolean
}

export async function issueInvoice(input: IssueInput): Promise<IssueResult> {
  const ws = input.workspace
  const db = tenantDb(ws.id)
  const integration = await prisma.business_integrations.findFirst({ where: { workspace_id: ws.id, provider: 'nubefact', status: { not: 'paused' } } })
  if (!integration) return { ok: false, error: 'not_connected' }
  const secrets = openSecrets(integration.secrets)
  if (!secrets.route || !secrets.token) return { ok: false, error: 'not_connected' }
  const cfg = nubefactConfig(integration.config)

  const order = await db.orders.findFirst({
    where: { id: input.orderId },
    select: { id: true, number: true, currency: true, discount: true, delivery_fee: true, fees_total: true, conversation_id: true, order_items: { select: { name: true, variant_name: true, quantity: true, unit_price: true, sku: true, service_id: true }, orderBy: { sort_order: 'asc' } } },
  })
  if (!order) return { ok: false, error: 'order_not_found' }

  const lines = order.order_items.map((i) => ({
    name: i.variant_name ? `${i.name} (${i.variant_name})` : i.name,
    quantity: i.quantity,
    unitPrice: Number(i.unit_price),
    service: !!i.service_id,
    code: i.sku,
  }))
  if (Number(order.delivery_fee) > 0) lines.push({ name: 'Delivery', quantity: 1, unitPrice: Number(order.delivery_fee), service: true, code: null })
  if (Number(order.fees_total) > 0) lines.push({ name: 'Cargos adicionales', quantity: 1, unitPrice: Number(order.fees_total), service: true, code: null })

  const base: Omit<InvoiceInput, 'numero'> = {
    docType: input.docType,
    serie: input.docType === 'factura' ? cfg.serie_factura : cfg.serie_boleta,
    customer: input.customer,
    currency: order.currency,
    igv: cfg.igv,
    igvPercent: cfg.igv_percent,
    lines,
    discount: Number(order.discount),
    issueDate: new Date(),
    timeZone: ws.timezone || 'America/Lima',
    note: `Pedido #${order.number}`,
    uniqueCode: `WSL${order.number}-${input.docType === 'factura' ? 'F' : 'B'}`,
  }
  const issues = validateInvoice({ ...base, numero: 1 })
  if (issues.length) return { ok: false, error: 'invalid', issues }

  let res: NubefactResponse | null = null
  let numero = 0
  // A number already used in Nubefact (code 23): take the next one.
  for (let attempt = 0; attempt < 5; attempt++) {
    numero = await reserveNumber(integration.id, input.docType)
    try {
      res = await post(integration.id, secrets.route, secrets.token, cfg.auth_style, nubefactPayload({ ...base, numero }))
    } catch (err) {
      return { ok: false, error: 'nubefact', message: err instanceof Error ? err.message : String(err) }
    }
    if (res.codigo !== 23) break
  }
  if (!res || res.errors) return { ok: false, error: 'nubefact', message: `${res?.errors ?? 'Nubefact error'}${res?.codigo ? ` (código ${res.codigo})` : ''}` }

  const created = await prisma.e_invoices.create({
    data: {
      workspace_id: ws.id,
      order_id: order.id,
      doc_type: input.docType,
      serie: res.serie ?? base.serie,
      numero: Number(res.numero ?? numero),
      customer_doc_type: input.customer.docType,
      customer_doc_number: input.customer.docNumber,
      customer_name: input.customer.name || 'CLIENTES VARIOS',
      currency: order.currency,
      total: nubefactPayload({ ...base, numero }).total,
      status: statusOf(res),
      sunat_description: res.sunat_description ?? null,
      link: res.enlace ?? null,
      pdf_url: pdfOf(res),
      xml_url: res.enlace_del_xml || null,
      created_by: input.userId,
    },
  })

  let sent: 'sent' | 'window_closed' | 'no_conversation' | 'failed' | 'skipped' = 'skipped'
  if (input.sendToCustomer && created.pdf_url) sent = await sendPdf(ws.id, order.conversation_id, created.id, input.userId)

  return {
    ok: true,
    invoice: { id: created.id, serie: created.serie, numero: created.numero, status: created.status, pdf_url: created.pdf_url, sunat_description: created.sunat_description },
    sent,
  }
}

/** Sends the receipt's PDF in the order's conversation (within the reply window). */
export async function sendPdf(workspaceId: string, conversationId: string | null, invoiceId: string, userId: string | null): Promise<'sent' | 'window_closed' | 'no_conversation' | 'failed'> {
  if (!conversationId) return 'no_conversation'
  const db = tenantDb(workspaceId)
  const [conv, inv] = await Promise.all([
    db.conversations.findFirst({ where: { id: conversationId }, select: { channel_type: true, last_customer_message_at: true } }),
    prisma.e_invoices.findFirst({ where: { id: invoiceId, workspace_id: workspaceId } }),
  ])
  if (!conv || !inv?.pdf_url) return 'no_conversation'
  const last = conv.last_customer_message_at ? new Date(conv.last_customer_message_at).toISOString() : null
  if (!windowState((conv.channel_type ?? 'whatsapp') as never, last).open) return 'window_closed'
  const label = inv.doc_type === 'factura' ? 'Factura' : 'Boleta'
  try {
    const r = await sendMessage({
      workspaceId,
      conversationId,
      content: { type: 'media', mediaType: 'document', url: inv.pdf_url, filename: `${label}-${inv.serie}-${inv.numero}.pdf`, caption: `${label} electrónica ${inv.serie}-${inv.numero}` },
      sender: { type: 'agent', userId },
      metadata: { source: 'e_invoice', invoice_id: inv.id },
    })
    if (r.status === 'failed') return 'failed'
    await prisma.e_invoices.updateMany({ where: { id: inv.id }, data: { sent_to_customer_at: new Date() } })
    return 'sent'
  } catch {
    return 'failed'
  }
}

/** Asks Nubefact again (pending receipts: SUNAT answered later). */
export async function refreshInvoice(workspaceId: string, invoiceId: string) {
  const inv = await prisma.e_invoices.findFirst({ where: { id: invoiceId, workspace_id: workspaceId } })
  if (!inv) return null
  const integration = await prisma.business_integrations.findFirst({ where: { workspace_id: workspaceId, provider: 'nubefact' } })
  if (!integration) return inv
  const secrets = openSecrets(integration.secrets)
  const r = await post(integration.id, secrets.route, secrets.token, nubefactConfig(integration.config).auth_style, {
    operacion: 'consultar_comprobante',
    tipo_de_comprobante: inv.doc_type === 'factura' ? 1 : 2,
    serie: inv.serie,
    numero: inv.numero,
  })
  if (r.errors) return inv
  const [updated] = await prisma.e_invoices.updateManyAndReturn({
    where: { id: inv.id },
    data: { status: statusOf(r), sunat_description: r.sunat_description ?? inv.sunat_description, pdf_url: pdfOf(r) ?? inv.pdf_url, xml_url: r.enlace_del_xml || inv.xml_url },
  })
  return updated ?? inv
}

/** Checks RUTA + TOKEN with a harmless query (a receipt that doesn't exist). */
export async function testNubefact(integrationId: string, route: string, token: string): Promise<void> {
  const r = await post(integrationId, route, token, undefined, { operacion: 'consultar_comprobante', tipo_de_comprobante: 2, serie: 'B999', numero: 99999999 })
  if (r.codigo === 10 || r.codigo === 11 || r.codigo === 50 || r.codigo === 51) throw new IntegrationError('auth', r.errors ?? 'Nubefact rejected the route or token')
}
