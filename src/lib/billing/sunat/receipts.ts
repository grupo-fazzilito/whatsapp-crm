import 'server-only'
import { prisma } from '@/lib/db/prisma'
import QRCode from 'qrcode'
import { sendEmail, type EmailAttachment } from '@/lib/email/send'
import { formatPlanCents } from '../subscription-pricing'
import { overageByInvoice } from '../overage'
import { getSunatConfig, type SunatConfig } from './config'
import { SunatApiError, sunatJson, sunatRequest } from './client'
import { apiDocument, issueDate, receiptDraft, type ReceiptKind } from './draft'
import { culqiModeOf } from '../culqi'
import { QR_CID, qrText, receiptNumber, renderReceiptEmail, type ApiReceipt } from './receipt-email'

// SUNAT boleta / factura of every plan charge, through the shared api-sunat
// service: create the document, send it to SUNAT, mail the business. Each
// step is saved, so a failure is retried by the cron from where it stopped.
//
// Statuses: pending (to create) → issued (created, not accepted yet) →
// accepted. error = will be retried; rejected = SUNAT said no (the admin can
// issue a new one with «Reintentar»).

const LEASE_MS = 10 * 60_000
const MAX_DELAY_MS = 6 * 3_600_000
const BATCH = 20

const path = (kind: string) => (kind === 'factura' ? '/v1/invoices' : '/v1/boletas')
const backoff = (attempts: number) => Math.min(5 * 60_000 * 2 ** Math.max(0, attempts - 1), MAX_DELAY_MS)

/** A Culqi sandbox charge (chr_test_…): no real money. */
export const isTestCharge = (invoiceId: string) => culqiModeOf(invoiceId) === 'test'

const MODE_TTL_MS = 60_000
let modeCache: { at: number; production: boolean } | null = null

/** Whether Whasalia's company in api-sunat is in production (cached a minute); null when it can't be read. */
export async function sunatProduction(cfg: SunatConfig): Promise<boolean | null> {
  if (modeCache && Date.now() - modeCache.at < MODE_TTL_MS) return modeCache.production
  try {
    const res = await sunatJson<{ data?: { modo_produccion?: boolean } }>(cfg, `/v1/companies/${cfg.companyId}/sunat`)
    modeCache = { at: Date.now(), production: !!res.data?.modo_produccion }
    return modeCache.production
  } catch (err) {
    console.warn('[sunat] mode not read:', err instanceof Error ? err.message : err)
    return null
  }
}

/** Tests: forget the cached beta / production mode. */
export function forgetSunatMode() {
  modeCache = null
}

/**
 * Sandbox charges get a receipt only while SUNAT is in beta (to try the whole
 * flow); in production, or when the mode can't be read, they are left alone.
 */
async function skipTestCharge(cfg: SunatConfig, invoiceId: string): Promise<boolean> {
  return isTestCharge(invoiceId) && (await sunatProduction(cfg)) !== false
}

async function draftFor(invoiceId: string) {
  const inv = await prisma.subscription_invoices.findUnique({ where: { invoice_id: invoiceId } })
  if (!inv) return null
  const [account, overage] = await Promise.all([
    prisma.billing_accounts.findUnique({ where: { workspace_id: inv.workspace_id } }),
    overageByInvoice({ invoice_id: invoiceId }),
  ])
  const o = overage.get(invoiceId) ?? { credits: 0, cents: 0 }
  return { inv, result: receiptDraft({ invoice: inv, overage: o, account }) }
}

/**
 * A charge was made: its receipt is queued and issued now (never throws).
 * Charges before SUNAT was turned on, and free ones, get none.
 */
export async function queueReceipt(invoiceId: string): Promise<void> {
  try {
    const cfg = await getSunatConfig()
    if (!cfg) return
    if (await skipTestCharge(cfg, invoiceId)) return
    const d = await draftFor(invoiceId)
    if (!d || new Date(d.inv.created_at).getTime() < cfg.since.getTime()) return
    if (!d.result.ok && d.result.error === 'zero_amount') return
    const kind: ReceiptKind = d.result.ok ? d.result.draft.kind : 'boleta'
    await prisma.sunat_receipts.createMany({
      data: [{
        invoice_id: invoiceId,
        workspace_id: d.inv.workspace_id,
        kind,
        serie: kind === 'factura' ? cfg.serieFactura : cfg.serieBoleta,
        total_cents: d.inv.amount_cents,
      }],
      skipDuplicates: true,
    })
    await processReceipt(cfg, invoiceId)
  } catch (err) {
    console.error(`[sunat] receipt for ${invoiceId} failed:`, err instanceof Error ? err.message : err)
  }
}

type Outcome = 'accepted' | 'issued' | 'error' | 'rejected' | 'skipped'

/** One step forward for one receipt (claimed, so two runs never do it twice). */
async function processReceipt(cfg: SunatConfig, invoiceId: string): Promise<Outcome> {
  // SUNAT moved to production while a sandbox receipt was on its way: it stops here.
  if (await skipTestCharge(cfg, invoiceId)) return 'skipped'
  const now = new Date()
  const claimed = await prisma.sunat_receipts.updateMany({
    where: { invoice_id: invoiceId, status: { in: ['pending', 'issued', 'error'] }, next_try_at: { lte: now } },
    data: { next_try_at: new Date(now.getTime() + LEASE_MS), attempts: { increment: 1 }, updated_at: now },
  })
  if (!claimed.count) return 'skipped'
  const row = await prisma.sunat_receipts.findUniqueOrThrow({ where: { invoice_id: invoiceId } })

  const fail = async (status: 'error' | 'rejected', message: string, extra: { sunat_code?: string | null; sunat_description?: string | null } = {}) => {
    await prisma.sunat_receipts.update({
      where: { invoice_id: invoiceId },
      data: { status, last_error: message.slice(0, 500), next_try_at: new Date(Date.now() + backoff(row.attempts)), updated_at: new Date(), ...extra },
    })
    console.warn(`[sunat] ${row.serie} for ${invoiceId}: ${status} — ${message}`)
    return status
  }

  let remoteId = row.remote_id
  let kind = row.kind
  // 1. Create the document in api-sunat (the business's data as it is now).
  if (!remoteId) {
    const d = await draftFor(invoiceId)
    if (!d) return fail('error', 'charge not found')
    if (!d.result.ok) return fail('error', d.result.error === 'no_account' ? 'El negocio no tiene datos de facturación (DNI/RUC).' : d.result.error)
    const draft = d.result.draft
    kind = draft.kind
    const serie = kind === 'factura' ? cfg.serieFactura : cfg.serieBoleta
    try {
      const body = apiDocument(draft, { companyId: cfg.companyId, branchId: cfg.branchId, serie, date: issueDate(new Date(d.inv.created_at), now) })
      const res = await sunatJson<{ data: { id: number | string; serie: string; correlativo: string; mto_imp_venta: string | number } }>(cfg, path(kind), { method: 'POST', json: body })
      remoteId = String(res.data.id)
      const shown = Math.round(Number(res.data.mto_imp_venta) * 100)
      if (shown !== draft.total_cents) console.warn(`[sunat] ${res.data.serie}-${res.data.correlativo} shows ${shown} cents, charged ${draft.total_cents}`)
      await prisma.sunat_receipts.update({
        where: { invoice_id: invoiceId },
        data: {
          remote_id: remoteId,
          kind,
          serie: res.data.serie,
          numero: parseInt(res.data.correlativo, 10) || null,
          status: 'issued',
          customer: draft.customer as object,
          last_error: null,
          updated_at: new Date(),
        },
      })
    } catch (err) {
      return fail('error', err instanceof Error ? err.message : String(err))
    }
  }

  // 2. Send it to SUNAT.
  try {
    const res = await sunatRequest(cfg, `${path(kind)}/${remoteId}/send-sunat`, { method: 'POST' })
    const body = (await res.json().catch(() => null)) as { success?: boolean; message?: string; data?: { estado_sunat?: string; respuesta_sunat?: string } } | null
    const answer = parseAnswer(body?.data?.respuesta_sunat)
    if (body?.data?.estado_sunat === 'ACEPTADO') {
      await prisma.sunat_receipts.update({
        where: { invoice_id: invoiceId },
        data: { status: 'accepted', sunat_code: answer.code, sunat_description: answer.description, last_error: null, updated_at: new Date() },
      })
      await mailReceipt(cfg, invoiceId).catch((e) => console.warn('[sunat] receipt email failed:', e instanceof Error ? e.message : e))
      return 'accepted'
    }
    // A CDR code 2000–3999 is SUNAT rejecting the document; anything else (network, SOAP, 5xx) is retried.
    const code = Number(answer.code)
    if (Number.isInteger(code) && code >= 2000 && code < 4000) {
      return fail('rejected', `SUNAT ${answer.code}: ${answer.description ?? ''}`, { sunat_code: answer.code, sunat_description: answer.description })
    }
    return fail('error', body?.message ?? `HTTP ${res.status}`, { sunat_code: answer.code, sunat_description: answer.description })
  } catch (err) {
    return fail('error', err instanceof Error ? err.message : String(err))
  }
}

/** respuesta_sunat is a JSON string: {code, description | message}. */
export function parseAnswer(raw: unknown): { code: string | null; description: string | null } {
  if (typeof raw !== 'string' || !raw) return { code: null, description: null }
  try {
    const j = JSON.parse(raw) as { code?: unknown; description?: unknown; message?: unknown }
    return {
      code: j.code == null ? null : String(j.code),
      description: typeof j.description === 'string' ? j.description : typeof j.message === 'string' ? j.message : null,
    }
  } catch {
    return { code: null, description: raw.slice(0, 300) }
  }
}

/** A receipt's file in api-sunat: pdf (half a sheet, A5), xml or cdr (zip); null when it can't be had. */
async function remoteFile(cfg: SunatConfig, kind: string, remoteId: string, file: 'pdf' | 'xml' | 'cdr'): Promise<Response | null> {
  const base = `${path(kind)}/${remoteId}`
  if (file === 'pdf') {
    const gen = await sunatRequest(cfg, `${base}/generate-pdf?format=A5`, { method: 'POST' })
    if (!gen.ok) return null
  }
  const res = await sunatRequest(cfg, `${base}/download-${file}`)
  return res.ok ? res : null
}

/** PDF and XML of the receipt to attach; the ones that can't be had are left out. */
async function receiptAttachments(cfg: SunatConfig, kind: string, remoteId: string, number: string): Promise<EmailAttachment[]> {
  const out: EmailAttachment[] = []
  for (const [file, type] of [['pdf', 'application/pdf'], ['xml', 'application/xml']] as const) {
    try {
      const res = await remoteFile(cfg, kind, remoteId, file)
      if (res) out.push({ filename: `${number}.${file}`, content: Buffer.from(await res.arrayBuffer()), contentType: type })
    } catch (err) {
      console.warn(`[sunat] ${number}.${file} not attached:`, err instanceof Error ? err.message : err)
    }
  }
  return out
}

/** Sends the business its receipt (once): the boleta / factura in the email, with its PDF and XML attached. */
async function mailReceipt(cfg: SunatConfig, invoiceId: string) {
  const claimed = await prisma.sunat_receipts.updateMany({ where: { invoice_id: invoiceId, emailed_at: null }, data: { emailed_at: new Date() } })
  if (!claimed.count) return
  const r = await prisma.sunat_receipts.findUniqueOrThrow({ where: { invoice_id: invoiceId }, include: { workspaces: { select: { name: true } } } })
  const to = (r.customer as { email?: string } | null)?.email
  if (!to || !r.remote_id) return
  const site = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.whasalia.com').replace(/\/$/, '')
  const billingUrl = `${site}/settings?tab=invoicing`
  const label = `${r.kind === 'factura' ? 'Factura' : 'Boleta'} ${r.serie}-${r.numero ?? ''}`

  let doc: ApiReceipt | null = null
  try {
    doc = (await sunatJson<{ data: ApiReceipt }>(cfg, `${path(r.kind)}/${r.remote_id}`)).data
  } catch (err) {
    console.warn(`[sunat] ${label}: document not read for the email:`, err instanceof Error ? err.message : err)
  }

  if (!doc) {
    // Without the document, at least say it's ready and where to get it.
    await sendEmail({
      to,
      subject: `${label} de Whasalia por ${formatPlanCents(r.total_cents)}`,
      text: [`Hola, ${r.workspaces.name}:`, '', `Tu ${r.kind === 'factura' ? 'factura electrónica' : 'boleta electrónica'} ${r.serie}-${r.numero ?? ''} por ${formatPlanCents(r.total_cents)} (IGV incluido) ya fue aceptada por SUNAT.`, '', `Descárgala en Configuración → Facturación: ${billingUrl}`, '', 'Gracias por usar Whasalia.'].join('\n'),
    })
    return
  }

  const number = receiptNumber(doc)
  const files = await receiptAttachments(cfg, r.kind, r.remote_id, number)
  const qr = await QRCode.toBuffer(qrText(doc), { type: 'png', width: 220, margin: 1, errorCorrectionLevel: 'M' }).catch(() => null)
  const mail = renderReceiptEmail({
    receipt: doc,
    kind: r.kind === 'factura' ? 'factura' : 'boleta',
    greetingName: r.workspaces.name,
    logoUrl: `${site}/images/logo/whasalia-logo-light.png`,
    billingUrl,
    withQr: !!qr,
    withFiles: files.length > 0,
  })
  await sendEmail({
    to,
    ...mail,
    attachments: [...(qr ? [{ filename: 'qr.png', content: qr, contentType: 'image/png', inlineId: QR_CID }] : []), ...files],
  })
}

/**
 * Cron: queues the charges that have no receipt yet (made while SUNAT was
 * down or before the business filled in its details) and moves the due ones
 * forward.
 */
export async function runSunatReceipts(): Promise<{ processed: number; accepted: number }> {
  const cfg = await getSunatConfig()
  if (!cfg) return { processed: 0, accepted: 0 }
  // In production (or mode unknown) sandbox charges are left out, so they never take the batch's places.
  const noTest = (await sunatProduction(cfg)) !== false ? { NOT: { invoice_id: { startsWith: 'chr_test_' } } } : {}
  const missing = await prisma.subscription_invoices.findMany({
    where: { created_at: { gte: cfg.since }, amount_cents: { gt: 0 }, sunat_receipts: { is: null }, ...noTest },
    select: { invoice_id: true },
    take: BATCH,
  })
  for (const m of missing) await queueReceipt(m.invoice_id)
  const due = await prisma.sunat_receipts.findMany({
    where: { status: { in: ['pending', 'issued', 'error'] }, next_try_at: { lte: new Date() }, ...noTest },
    orderBy: { next_try_at: 'asc' },
    select: { invoice_id: true },
    take: BATCH,
  })
  let accepted = 0
  for (const d of due) if ((await processReceipt(cfg, d.invoice_id)) === 'accepted') accepted++
  return { processed: missing.length + due.length, accepted }
}

/** Superadmin «Reintentar»: now, and a rejected one gets a new document. */
export async function retryReceipt(invoiceId: string): Promise<void> {
  const cfg = await getSunatConfig()
  if (!cfg) return
  const row = await prisma.sunat_receipts.findUnique({ where: { invoice_id: invoiceId } })
  if (!row) return queueReceipt(invoiceId)
  if (row.status === 'accepted') return
  await prisma.sunat_receipts.update({
    where: { invoice_id: invoiceId },
    data: {
      next_try_at: new Date(),
      updated_at: new Date(),
      ...(row.status === 'rejected' ? { status: 'pending', remote_id: null, numero: null, sunat_code: null, sunat_description: null } : {}),
    },
  })
  await processReceipt(cfg, invoiceId).catch((err) => console.error('[sunat] retry failed:', err instanceof Error ? err.message : err))
}

/** Superadmin «Probar conexión»: logs in and reads Whasalia's company. */
export async function checkSunatConnection(): Promise<{ ok: true; company: string } | { ok: false; error: string }> {
  const c = await getSunatConfig({ evenIfOff: true })
  if (!c) return { ok: false, error: 'Faltan datos (URL, usuario, clave, empresa o sucursal).' }
  try {
    const res = await sunatJson<{ data?: { razon_social?: string; ruc?: string; modo_produccion?: boolean } }>(c, `/v1/companies/${c.companyId}/sunat`)
    const co = res.data
    return { ok: true, company: `${co?.razon_social ?? ''} (RUC ${co?.ruc ?? '?'}) · ${co?.modo_produccion ? 'producción' : 'beta'}` }
  } catch (err) {
    return { ok: false, error: err instanceof SunatApiError ? `${err.status} ${err.message}` : err instanceof Error ? err.message : String(err) }
  }
}

/** The receipt's file for its business: pdf, xml or cdr (zip). */
export async function receiptFile(workspaceId: string, invoiceId: string, file: 'pdf' | 'xml' | 'cdr'): Promise<Response | null> {
  const cfg = await getSunatConfig()
  if (!cfg) return null
  const row = await prisma.sunat_receipts.findFirst({ where: { invoice_id: invoiceId, workspace_id: workspaceId, status: 'accepted' } })
  if (!row?.remote_id) return null
  return remoteFile(cfg, row.kind, row.remote_id, file)
}
