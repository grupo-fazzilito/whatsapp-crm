import 'server-only'
import { prisma, type Db } from '@/lib/db/prisma'
import { normalizePhone, phonesMatch } from '@/lib/whatsapp/phone-utils'
import type { ZohoClient } from './api'
import { dealHash, localStageFor, profileFromZoho, profileHash, type FieldMapping, type ZohoSettings } from './model'

// Zoho → Whasalia: Leads and Contacts create or update the Whasalia contact
// (matched by our link, then phone, then email); a Deal's stage moves the
// linked Whasalia deal to the mapped stage. Writes run with
// whasalia.zoho_inbound = 1 so the outbound triggers don't send them back,
// and a record whose values hash to what we last synced is skipped (our own
// write coming back as a notification).

type Tx = Parameters<Extract<Parameters<Db['$transaction']>[0], (tx: never) => unknown>>[0]

/** Runs `fn` in a transaction the Zoho triggers ignore. */
export async function asInbound<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('whasalia.zoho_inbound', '1', true)`
    return fn(tx)
  })
}

/** Fields to read from Leads/Contacts for the mapping. */
export function contactReadFields(map: FieldMapping[]): string[] {
  return [...new Set(['First_Name', 'Last_Name', 'Account_Name', ...map.map((m) => m.target)])].slice(0, 50)
}

async function matchContact(workspaceId: string, module: string, zohoId: string, phone: string | null, email: string | null): Promise<{ id: string; linked: boolean } | null> {
  const byLink = await prisma.zoho_links.findFirst({ where: { workspace_id: workspaceId, entity: 'contact', zoho_module: module, zoho_id: zohoId }, select: { local_id: true } })
  if (byLink) return { id: byLink.local_id, linked: true }
  const digits = phone ? normalizePhone(phone) : ''
  if (digits.length >= 7) {
    const exact = await prisma.contacts.findFirst({ where: { workspace_id: workspaceId, phone: { in: [`+${digits}`, digits, phone!] } }, select: { id: true } })
    if (exact) return { id: exact.id, linked: false }
    const tail = digits.slice(-8)
    const candidates = await prisma.contacts.findMany({ where: { workspace_id: workspaceId, phone: { contains: tail } }, select: { id: true, phone: true }, take: 50 })
    const m = candidates.find((c) => phonesMatch(c.phone ?? '', digits))
    if (m) return { id: m.id, linked: false }
  }
  if (email) {
    const byEmail = await prisma.contacts.findFirst({ where: { workspace_id: workspaceId, email: { equals: email, mode: 'insensitive' } }, select: { id: true } })
    if (byEmail) return { id: byEmail.id, linked: false }
  }
  return null
}

/**
 * Applies Zoho Leads/Contacts to Whasalia. A converted Lead is skipped:
 * its Contact arrives on its own and takes over the link (same phone/email).
 * Returns how many contacts were created or updated.
 */
export async function applyContactRecords(workspaceId: string, settings: ZohoSettings, module: 'Leads' | 'Contacts', records: Record<string, unknown>[]): Promise<number> {
  let applied = 0
  for (const rec of records) {
    const zohoId = rec.id ? String(rec.id) : null
    if (!zohoId || rec.Converted__s === true) continue
    const p = profileFromZoho(rec, settings.field_map)
    const hash = profileHash(p)
    const match = await matchContact(workspaceId, module, zohoId, p.phone, p.email)
    if (match?.linked) {
      const link = await prisma.zoho_links.findUnique({ where: { workspace_id_entity_local_id: { workspace_id: workspaceId, entity: 'contact', local_id: match.id } }, select: { last_hash: true } })
      if (link?.last_hash === hash) continue
    }
    // A Lead never takes the link of a contact already tied to a Zoho Contact (a duplicate Lead).
    const current = match && !match.linked
      ? await prisma.zoho_links.findUnique({ where: { workspace_id_entity_local_id: { workspace_id: workspaceId, entity: 'contact', local_id: match.id } }, select: { zoho_module: true } })
      : null
    const keepLink = module === 'Leads' && current?.zoho_module === 'Contacts'
    const phoneDigits = p.phone ? normalizePhone(p.phone) : ''
    const phone = phoneDigits.length >= 7 ? `+${phoneDigits}` : null
    // A name that is just the phone (we send it when there is no name) isn't a name.
    const name = p.name && normalizePhone(p.name) !== phoneDigits ? p.name : null
    const custom = settings.field_map.filter((m) => m.source.startsWith('cf:'))
    await asInbound(async (tx) => {
      let contactId = match?.id ?? null
      if (contactId) {
        const data: Record<string, string> = {}
        if (name) data.name = name
        if (phone) data.phone = phone
        if (p.email) data.email = p.email
        if (p.company) data.company = p.company
        if (Object.keys(data).length) await tx.contacts.updateMany({ where: { workspace_id: workspaceId, id: contactId }, data: { ...data, updated_at: new Date() } })
      } else {
        if (!name && !phone && !p.email) return
        const c = await tx.contacts.create({ data: { workspace_id: workspaceId, name: name ?? phone ?? p.email, phone, email: p.email, company: p.company }, select: { id: true } })
        contactId = c.id
      }
      for (const m of custom) {
        const raw = rec[m.target]
        const value = raw === null || raw === undefined ? null : typeof raw === 'object' ? ((raw as { name?: string }).name ?? null) : String(raw)
        if (value === null) continue
        const fieldId = m.source.slice(3)
        const exists = await tx.custom_fields.findFirst({ where: { workspace_id: workspaceId, id: fieldId }, select: { id: true } })
        if (!exists) continue
        await tx.contact_custom_values.upsert({
          where: { contact_id_custom_field_id: { contact_id: contactId, custom_field_id: fieldId } },
          create: { workspace_id: workspaceId, contact_id: contactId, custom_field_id: fieldId, value: value.slice(0, 2000) },
          update: { value: value.slice(0, 2000) },
        })
      }
      if (keepLink) return
      await tx.zoho_links.upsert({
        where: { workspace_id_entity_local_id: { workspace_id: workspaceId, entity: 'contact', local_id: contactId } },
        create: { workspace_id: workspaceId, entity: 'contact', local_id: contactId, zoho_module: module, zoho_id: zohoId, last_hash: hash },
        update: { zoho_module: module, zoho_id: zohoId, last_hash: hash, synced_at: new Date() },
      })
    })
    applied++
  }
  return applied
}

/** A Zoho Deal's stage (and name/amount) on its linked Whasalia deal. Zoho-only deals are not imported. */
export async function applyDealRecords(workspaceId: string, settings: ZohoSettings, records: Record<string, unknown>[]): Promise<number> {
  let applied = 0
  for (const rec of records) {
    const zohoId = rec.id ? String(rec.id) : null
    const stage = typeof rec.Stage === 'string' ? rec.Stage : null
    if (!zohoId || !stage) continue
    const link = await prisma.zoho_links.findFirst({ where: { workspace_id: workspaceId, entity: 'deal', zoho_module: 'Deals', zoho_id: zohoId }, select: { local_id: true, last_hash: true } })
    if (!link) continue
    const title = typeof rec.Deal_Name === 'string' ? rec.Deal_Name : ''
    const amount = Number(rec.Amount ?? 0) || 0
    const hash = dealHash({ title, amount, stage })
    if (link.last_hash === hash) continue
    const deal = await prisma.deals.findFirst({ where: { workspace_id: workspaceId, id: link.local_id }, select: { id: true, pipeline_id: true, stage_id: true } })
    if (!deal) continue
    const stages = await prisma.pipeline_stages.findMany({ where: { workspace_id: workspaceId, pipeline_id: deal.pipeline_id }, select: { id: true, name: true } })
    const stageId = localStageFor(stage, stages, settings.stage_map)
    await asInbound(async (tx) => {
      const data: Record<string, unknown> = { updated_at: new Date(), value: amount }
      if (title) data.title = title.slice(0, 200)
      if (stageId && stageId !== deal.stage_id) data.stage_id = stageId
      await tx.deals.updateMany({ where: { workspace_id: workspaceId, id: deal.id }, data })
      await tx.zoho_links.updateMany({ where: { workspace_id: workspaceId, entity: 'deal', local_id: deal.id }, data: { last_hash: hash, synced_at: new Date() } })
    })
    applied++
  }
  return applied
}

/** Records named by a notification (ref "<Module>:<id>" or "<Module>:<id>:delete"). */
export async function applyInbound(client: ZohoClient, workspaceId: string, settings: ZohoSettings, refs: string[]): Promise<number> {
  const byModule = new Map<string, string[]>()
  let applied = 0
  for (const ref of refs) {
    const [module, id, op] = ref.split(':')
    if (op === 'delete') {
      // Deleted in Zoho: only our link goes; the Whasalia data stays.
      await prisma.zoho_links.deleteMany({ where: { workspace_id: workspaceId, zoho_module: module, zoho_id: id } })
      continue
    }
    byModule.set(module, [...(byModule.get(module) ?? []), id])
  }
  for (const [module, ids] of byModule) {
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100)
      if (module === 'Leads' || module === 'Contacts') {
        const recs = await client.getByIds(module, chunk, contactReadFields(settings.field_map))
        applied += await applyContactRecords(workspaceId, settings, module, recs)
      } else if (module === 'Deals') {
        const recs = await client.getByIds('Deals', chunk, ['Deal_Name', 'Stage', 'Amount'])
        applied += await applyDealRecords(workspaceId, settings, recs)
      }
    }
  }
  return applied
}
