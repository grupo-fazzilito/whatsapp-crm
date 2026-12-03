import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { canSpend } from '@/lib/billing/credits'
import { safeTimeZone } from '@/lib/ai/time'
import { siteUrl } from '@/lib/integrations/google/endpoints'
import { resultError, ZohoApiError, ZohoClient, type RecordResult } from './api'
import type { ZohoMeta } from './connection'
import {
  BATCH_SIZE, contactRecord, dealHash, dealRecord, noteContent, pushedProfileHash, zohoStageFor,
  type LocalContact, type LocalDeal, type ZohoContactModule, type ZohoSettings,
} from './model'

// Whasalia → Zoho: contacts as Leads (or the Contact a Lead became), tags,
// deals, and a note per closed chat.

export interface PushContext {
  workspaceId: string
  connectionId: string
  client: ZohoClient
  settings: ZohoSettings
  meta: ZohoMeta
  locale: string
  timeZone: string
  connectedBy: string | null
}

/** Per item: null = done, string = error to retry. */
export type ItemResults = Map<string, string | null>

type Link = { zoho_module: string; zoho_id: string; last_hash: string | null; tags: string[] }

export async function getLink(workspaceId: string, entity: 'contact' | 'deal', localId: string): Promise<Link | null> {
  return prisma.zoho_links.findUnique({
    where: { workspace_id_entity_local_id: { workspace_id: workspaceId, entity, local_id: localId } },
    select: { zoho_module: true, zoho_id: true, last_hash: true, tags: true },
  })
}

export async function saveLink(workspaceId: string, entity: 'contact' | 'deal', localId: string, data: { zoho_module: string; zoho_id: string; last_hash?: string | null; tags?: string[] }) {
  await prisma.zoho_links.upsert({
    where: { workspace_id_entity_local_id: { workspace_id: workspaceId, entity, local_id: localId } },
    create: { workspace_id: workspaceId, entity, local_id: localId, ...data, synced_at: new Date() },
    update: { ...data, synced_at: new Date() },
  })
}

/** Contacts with their custom values, tags and first-touch origin. */
export async function loadContacts(workspaceId: string, ids: string[]): Promise<LocalContact[]> {
  if (!ids.length) return []
  const rows = await prisma.contacts.findMany({
    where: { workspace_id: workspaceId, id: { in: ids } },
    select: {
      id: true, name: true, phone: true, email: true, company: true,
      contact_custom_values: { select: { custom_field_id: true, value: true } },
      contact_tags: { select: { tags: { select: { name: true } } } },
    },
  })
  const touches = await prisma.contact_touches.findMany({
    where: { workspace_id: workspaceId, contact_id: { in: ids } },
    orderBy: { created_at: 'asc' },
    select: { contact_id: true, source_type: true, headline: true, campaign_link_id: true },
  })
  const linkIds = [...new Set(touches.map((t) => t.campaign_link_id).filter((x): x is string => !!x))]
  const links = linkIds.length ? await prisma.campaign_links.findMany({ where: { workspace_id: workspaceId, id: { in: linkIds } }, select: { id: true, name: true } }) : []
  const linkName = new Map(links.map((l) => [l.id, l.name]))
  const first = new Map<string, (typeof touches)[number]>()
  for (const t of touches) if (!first.has(t.contact_id)) first.set(t.contact_id, t)
  return rows.map((r) => {
    const t = first.get(r.id)
    return {
      id: r.id,
      name: r.name,
      phone: r.phone,
      email: r.email,
      company: r.company,
      custom: Object.fromEntries(r.contact_custom_values.map((v) => [v.custom_field_id, v.value])),
      origin: t ? { source_type: t.source_type, headline: t.headline, link_name: t.campaign_link_id ? (linkName.get(t.campaign_link_id) ?? null) : null } : null,
      tags: r.contact_tags.map((ct) => ct.tags.name),
    }
  })
}

/** Zoho tag names: at most 25 characters, no commas. */
export function zohoTagName(name: string): string {
  return name.replace(/[,]/g, ' ').trim().slice(0, 25)
}

function allowedFor(meta: ZohoMeta, module: ZohoContactModule): Set<string> | null {
  if (module === 'Contacts') return meta.contact_fields?.length ? new Set(meta.contact_fields) : null
  return meta.lead_fields?.length ? new Set(meta.lead_fields.map((f) => f.api_name)) : null
}

function recordFor(ctx: PushContext, c: LocalContact, module: ZohoContactModule) {
  return contactRecord(c, ctx.settings.field_map, module, allowedFor(ctx.meta, module), ctx.locale)
}

/** A field Zoho rejected (e.g. a restricted picklist value in Lead_Source): send the record again without it. */
function rejectedField(r: RecordResult | undefined): string | null {
  if (!r || r.status === 'success') return null
  const f = r.details?.api_name
  return r.code === 'INVALID_DATA' && typeof f === 'string' && f !== 'id' && f !== 'Last_Name' ? f : null
}

/**
 * The Zoho Contact a Lead became after a conversion (the Lead record keeps
 * Converted__s; $converted_detail names the Contact when Zoho returns it),
 * else the Contact with the same email or phone. Null when the Lead is
 * gone and nothing matches.
 */
export async function resolveConvertedLead(client: ZohoClient, leadId: string, c: Pick<LocalContact, 'email' | 'phone'>): Promise<{ module: 'Leads' | 'Contacts'; id: string } | null> {
  const rec = await client.getRecord('Leads', leadId)
  if (rec && rec.Converted__s !== true) return { module: 'Leads', id: leadId }
  const detail = rec?.$converted_detail as { contact?: unknown } | undefined
  const contact = detail?.contact
  const contactId = typeof contact === 'string' ? contact : contact && typeof contact === 'object' && 'id' in contact ? String((contact as { id: unknown }).id) : null
  if (contactId) return { module: 'Contacts', id: contactId }
  const found = await findInZoho(client, 'Contacts', c)
  return found ? { module: 'Contacts', id: found } : null
}

async function findInZoho(client: ZohoClient, module: string, c: Pick<LocalContact, 'email' | 'phone'>): Promise<string | null> {
  if (c.email) {
    const r = await client.search(module, { email: c.email })
    if (r[0]?.id) return String(r[0].id)
  }
  if (c.phone) {
    const r = await client.search(module, { phone: c.phone })
    if (r[0]?.id) return String(r[0].id)
  }
  return null
}

/**
 * Pushes contacts to Zoho in batches of 100. Linked ones are updated where
 * they live (Lead, or the Contact it was converted to). New ones are first
 * looked up in Contacts (by email, then phone) and, by phone, in Leads —
 * Zoho's phone fields aren't unique, so upsert can't dedupe them — and the
 * rest are upserted as Leads with Email as duplicate check.
 */
export async function pushContacts(ctx: PushContext, ids: string[]): Promise<ItemResults> {
  const out: ItemResults = new Map()
  const contacts = await loadContacts(ctx.workspaceId, ids)
  const found = new Set(contacts.map((c) => c.id))
  for (const id of ids) if (!found.has(id)) out.set(id, null) // deleted meanwhile
  if (!contacts.length) return out

  const links = new Map((await prisma.zoho_links.findMany({ where: { workspace_id: ctx.workspaceId, entity: 'contact', local_id: { in: contacts.map((c) => c.id) } } })).map((l) => [l.local_id, l]))
  const targets = new Map<string, { module: ZohoContactModule; id: string | null }>()
  for (const c of contacts) {
    const l = links.get(c.id)
    if (l && (l.zoho_module === 'Leads' || l.zoho_module === 'Contacts')) {
      targets.set(c.id, { module: l.zoho_module, id: l.zoho_id })
      continue
    }
    const inContacts = await findInZoho(ctx.client, 'Contacts', c)
    if (inContacts) targets.set(c.id, { module: 'Contacts', id: inContacts })
    else {
      const leadByPhone = !c.email && c.phone ? (await ctx.client.search('Leads', { phone: c.phone }))[0]?.id : null
      targets.set(c.id, { module: 'Leads', id: leadByPhone ? String(leadByPhone) : null })
    }
  }

  const done = async (c: LocalContact, module: ZohoContactModule, zohoId: string) => {
    await saveLink(ctx.workspaceId, 'contact', c.id, { zoho_module: module, zoho_id: zohoId, last_hash: pushedProfileHash(c, ctx.settings.field_map, module) })
    out.set(c.id, null)
  }

  // Updates by id, per module; Leads that fail because they were converted move to their Contact.
  const retryAsNew: LocalContact[] = []
  for (const mod of ['Leads', 'Contacts'] as const) {
    const batch = contacts.filter((c) => targets.get(c.id)?.module === mod && targets.get(c.id)?.id)
    for (let i = 0; i < batch.length; i += BATCH_SIZE) {
      const chunk = batch.slice(i, i + BATCH_SIZE)
      const results = await writeWithFieldRetry(chunk.map((c) => ({ ...recordFor(ctx, c, mod), id: targets.get(c.id)!.id! })), (recs) => ctx.client.update(mod, recs as never))
      for (const [j, c] of chunk.entries()) {
        const r = results[j]
        const zid = targets.get(c.id)!.id!
        if (r?.status === 'success') {
          await done(c, mod, zid)
          continue
        }
        if (mod === 'Leads') {
          const moved = await resolveConvertedLead(ctx.client, zid, c)
          if (moved?.module === 'Contacts') {
            const again = await writeWithFieldRetry([{ ...recordFor(ctx, c, 'Contacts'), id: moved.id }], (recs) => ctx.client.update('Contacts', recs as never))
            if (again[0]?.status === 'success') await done(c, 'Contacts', moved.id)
            else out.set(c.id, resultError(again[0]))
            continue
          }
          if (!moved) {
            retryAsNew.push(c)
            continue
          }
        } else if (!(await ctx.client.getRecord('Contacts', zid))) {
          // Deleted in Zoho: it goes again as a new Lead.
          retryAsNew.push(c)
          continue
        }
        out.set(c.id, resultError(r))
      }
    }
  }

  // New Leads: upsert with Email as duplicate check.
  const fresh = [...contacts.filter((c) => targets.get(c.id)?.module === 'Leads' && !targets.get(c.id)?.id), ...retryAsNew]
  for (let i = 0; i < fresh.length; i += BATCH_SIZE) {
    const chunk = fresh.slice(i, i + BATCH_SIZE)
    const results = await writeWithFieldRetry(chunk.map((c) => recordFor(ctx, c, 'Leads')), (recs) => ctx.client.upsert('Leads', recs, ['Email']))
    for (const [j, c] of chunk.entries()) {
      const r = results[j]
      if (r?.status === 'success' && r.details?.id) await done(c, 'Leads', String(r.details.id))
      else out.set(c.id, resultError(r))
    }
  }

  await syncTags(ctx, contacts.filter((c) => out.get(c.id) === null))
  return out
}

/** Writes a batch; records rejected for one field (INVALID_DATA on a field) are sent again without it, once. */
async function writeWithFieldRetry(records: Record<string, unknown>[], write: (recs: Record<string, unknown>[]) => Promise<RecordResult[]>): Promise<RecordResult[]> {
  const results = await write(records)
  const retry: number[] = []
  for (const [i, r] of results.entries()) {
    const f = rejectedField(r)
    if (f && f in records[i]) {
      delete records[i][f]
      retry.push(i)
    }
  }
  if (retry.length) {
    const again = await write(retry.map((i) => records[i]))
    for (const [k, i] of retry.entries()) results[i] = again[k]
  }
  return results
}

/** Adds the contact's new tags to its Zoho record and removes the ones taken off since the last push. */
async function syncTags(ctx: PushContext, contacts: LocalContact[]) {
  for (const c of contacts) {
    const link = await getLink(ctx.workspaceId, 'contact', c.id)
    if (!link) continue
    const now = [...new Set(c.tags.map(zohoTagName).filter(Boolean))]
    const before = link.tags ?? []
    const add = now.filter((t) => !before.includes(t))
    const remove = before.filter((t) => !now.includes(t))
    if (!add.length && !remove.length) continue
    try {
      if (add.length) await ctx.client.addTags(link.zoho_module, [link.zoho_id], add)
      if (remove.length) await ctx.client.removeTags(link.zoho_module, [link.zoho_id], remove)
      await prisma.zoho_links.updateMany({ where: { workspace_id: ctx.workspaceId, entity: 'contact', local_id: c.id }, data: { tags: now } })
    } catch (err) {
      if (err instanceof ZohoApiError && err.rateLimited) throw err
      console.error('[zoho] tags failed:', err instanceof Error ? err.message : err)
    }
  }
}

/** Link of a contact, pushing it first when it was never sent. */
async function contactLink(ctx: PushContext, contactId: string): Promise<Link | null> {
  const l = await getLink(ctx.workspaceId, 'contact', contactId)
  if (l) return l
  const r = await pushContacts(ctx, [contactId])
  const err = r.get(contactId)
  if (err) throw new Error(`contact: ${err}`)
  return getLink(ctx.workspaceId, 'contact', contactId)
}

/**
 * A deal goes to Zoho Deals with the mapped stage. Zoho Deals belong to a
 * Contact (a Lead can't hold a deal), so a contact that is still a Lead is
 * converted into a Contact first — the same thing Zoho does when a salesperson
 * qualifies a lead — and the deal is attached to that Contact.
 */
export async function pushDeal(ctx: PushContext, dealId: string): Promise<string | null> {
  const d = await prisma.deals.findFirst({
    where: { workspace_id: ctx.workspaceId, id: dealId },
    select: { id: true, title: true, value: true, status: true, stage_id: true, contact_id: true, expected_close_date: true, pipeline_stages: { select: { name: true } } },
  })
  if (!d) return null
  let contact: { module: string; id: string } | null = null
  if (d.contact_id) {
    let l = await contactLink(ctx, d.contact_id)
    if (l?.zoho_module === 'Leads') {
      try {
        const conv = await ctx.client.convertLead(l.zoho_id)
        if (conv.contactId) await saveLink(ctx.workspaceId, 'contact', d.contact_id, { zoho_module: 'Contacts', zoho_id: conv.contactId, last_hash: null })
      } catch (err) {
        if (err instanceof ZohoApiError && err.rateLimited) throw err
        // ID_ALREADY_CONVERTED or a deleted Lead: find where it went.
        const [c] = await loadContacts(ctx.workspaceId, [d.contact_id])
        const moved = await resolveConvertedLead(ctx.client, l.zoho_id, c ?? { email: null, phone: null })
        if (moved?.module === 'Contacts') await saveLink(ctx.workspaceId, 'contact', d.contact_id, { zoho_module: 'Contacts', zoho_id: moved.id, last_hash: null })
      }
      l = await getLink(ctx.workspaceId, 'contact', d.contact_id)
    }
    if (l?.zoho_module === 'Contacts') contact = { module: 'Contacts', id: l.zoho_id }
  }
  const local: LocalDeal = {
    id: d.id,
    title: d.title,
    value: Number(d.value),
    status: d.status,
    stage_id: d.stage_id,
    stage_name: d.pipeline_stages.name,
    expected_close_date: d.expected_close_date ? new Date(d.expected_close_date).toISOString().slice(0, 10) : null,
  }
  const stage = zohoStageFor(local, ctx.settings.stage_map, ctx.meta.deal_stages ?? [])
  const rec = dealRecord(local, stage, contact)
  const hash = dealHash({ title: String(rec.Deal_Name), amount: Number(rec.Amount), stage })
  const link = await getLink(ctx.workspaceId, 'deal', d.id)
  if (link) {
    const [r] = await ctx.client.update('Deals', [{ ...rec, id: link.zoho_id }])
    if (r?.status === 'success') {
      await saveLink(ctx.workspaceId, 'deal', d.id, { zoho_module: 'Deals', zoho_id: link.zoho_id, last_hash: hash })
      return null
    }
    // Deleted in Zoho: create it again below.
    if (await ctx.client.getRecord('Deals', link.zoho_id)) return resultError(r)
  }
  const [r] = await ctx.client.insert('Deals', [rec])
  if (r?.status !== 'success' || !r.details?.id) return resultError(r)
  await saveLink(ctx.workspaceId, 'deal', d.id, { zoho_module: 'Deals', zoho_id: String(r.details.id), last_hash: hash })
  return null
}

function formatDate(iso: Date, locale: string, timeZone: string): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: safeTimeZone(timeZone) }).format(iso)
}

/** Loads the summary function lazily (it pulls the AI stack). Swappable in tests. */
export const summaryDeps = {
  summarize: async (input: { workspaceId: string; conversationId: string; userId: string }) => {
    const { summarizeConversation } = await import('@/lib/ai/assist/service')
    return summarizeConversation(input)
  },
  canSpend,
}

/**
 * Note for a closed chat (ref "<conversation id>:<epoch>"). Option C uses
 * the AI summary and charges it like the inbox button does (canSpend +
 * spend 'summary'); without credits it sends option B and says so. A summary
 * already made after the last message is reused without a new charge.
 */
export async function pushNote(ctx: PushContext, ref: string): Promise<string | null> {
  if (ctx.settings.conversations === 'none') return null
  const conversationId = ref.split(':')[0]
  const conv = await prisma.conversations.findFirst({
    where: { workspace_id: ctx.workspaceId, id: conversationId },
    select: { id: true, contact_id: true, channel_type: true, channel_name: true, last_message_text: true, last_message_at: true, resolved_at: true, resolved_by: true, ai_summary: true, ai_summary_at: true },
  })
  if (!conv) return null
  const link = await contactLink(ctx, conv.contact_id)
  if (!link) return 'contact_not_linked'

  let summary: Parameters<typeof noteContent>[0]['summary'] = null
  let noCredits = false
  if (ctx.settings.conversations === 'ai_summary') {
    const fresh = conv.ai_summary && conv.ai_summary_at && (!conv.last_message_at || new Date(conv.ai_summary_at) >= new Date(conv.last_message_at))
    if (fresh) {
      try {
        summary = JSON.parse(conv.ai_summary!)
      } catch {
        summary = null
      }
    }
    if (!summary) {
      const userId = conv.resolved_by ?? ctx.connectedBy
      if (!(await summaryDeps.canSpend(ctx.workspaceId, 'summary'))) noCredits = true
      else if (userId) {
        try {
          summary = (await summaryDeps.summarize({ workspaceId: ctx.workspaceId, conversationId: conv.id, userId })).summary
        } catch (err) {
          if ((err as { code?: string })?.code === 'no_credits') noCredits = true
          else console.error('[zoho] summary failed, sending the last message:', err instanceof Error ? err.message : err)
        }
      }
    }
  }
  const closed = conv.resolved_at ? new Date(conv.resolved_at) : new Date(Number(ref.split(':')[1]) * 1000 || Date.now())
  const note = noteContent({
    locale: ctx.locale,
    closedAt: formatDate(closed, ctx.locale, ctx.timeZone),
    channel: conv.channel_name || conv.channel_type,
    lastMessage: conv.last_message_text,
    url: `${siteUrl()}/inbox?c=${conv.id}`,
    summary,
    noCredits,
  })
  let r = await ctx.client.addNote(link.zoho_module, link.zoho_id, note.title, note.content).catch((err) => {
    if (err instanceof ZohoApiError && !err.rateLimited && link.zoho_module === 'Leads') return { code: err.code ?? 'error', status: 'error', message: err.message } as RecordResult
    throw err
  })
  if (r && r.status !== 'success' && link.zoho_module === 'Leads') {
    // The Lead was converted meanwhile: the note goes to its Contact.
    const [c] = await loadContacts(ctx.workspaceId, [conv.contact_id])
    const moved = await resolveConvertedLead(ctx.client, link.zoho_id, c ?? { email: null, phone: null })
    if (moved?.module === 'Contacts') {
      await saveLink(ctx.workspaceId, 'contact', conv.contact_id, { zoho_module: 'Contacts', zoho_id: moved.id, last_hash: null })
      r = await ctx.client.addNote('Contacts', moved.id, note.title, note.content)
    }
  }
  return r && r.status !== 'success' ? resultError(r) : null
}
