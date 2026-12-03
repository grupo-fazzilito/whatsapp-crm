import 'server-only'
import { Prisma } from '@/generated/prisma/client'
import { tenantDb } from '@/lib/db/tenant'
import { isUuid } from '@/lib/workspace/constants'
import { isBsuid } from '@/lib/whatsapp/phone-utils'
import {
  MERGE_FIELDS,
  defaultPick,
  type MergeChoices,
  type MergeField,
  type MergePreview,
  type MergeSide,
} from './merge-shared'

// «Unir con otro contacto»: the same customer wrote from two accounts and
// became two contacts. Everything of the source contact moves to the target
// (chats stay one per account, now under one contact) and the source is
// deleted, in one transaction confined to the workspace.

export { MERGE_FIELDS, defaultPick, type MergeChoices, type MergeField, type MergePreview } from './merge-shared'

type Tx = Parameters<Parameters<ReturnType<typeof tenantDb>['$transaction']>[0]>[0]

/** Tables whose rows just change contact_id (no unique key involving it). */
const PLAIN_MODELS = [
  'contact_notes',
  'contact_touches',
  'deals',
  'orders',
  'bookings',
  'tasks',
  'carts',
  'feedback',
  'followup_schedules',
  'messenger_subscribers',
  'broadcast_recipients',
  'automation_logs',
  'automation_pending_executions',
  'ai_chat_logs',
  'stock_waitlist',
  'patient_intake',
  'property_captures',
  'whatsapp_calls',
] as const

export class MergeError extends Error {
  constructor(public code: 'not_found' | 'same_contact' | 'invalid') {
    super(code)
    this.name = 'MergeError'
  }
}

const CONTACT_SELECT = { id: true, name: true, phone: true, email: true, company: true, avatar_url: true, created_at: true } as const

async function side(db: ReturnType<typeof tenantDb>, id: string): Promise<MergeSide | null> {
  const contact = await db.contacts.findFirst({ where: { id }, select: CONTACT_SELECT })
  if (!contact) return null
  const [identities, tags, values, conversations] = await Promise.all([
    db.contact_identities.findMany({ where: { contact_id: id }, select: { channel_type: true, external_id: true, handle: true }, orderBy: { created_at: 'asc' } }),
    db.contact_tags.findMany({ where: { contact_id: id }, select: { tag_id: true } }),
    db.contact_custom_values.findMany({ where: { contact_id: id }, select: { custom_field_id: true, value: true } }),
    db.conversations.count({ where: { contact_id: id } }),
  ])
  return {
    ...contact,
    created_at: contact.created_at ? new Date(contact.created_at).toISOString() : null,
    identities,
    tag_ids: tags.map((t) => t.tag_id),
    custom_values: Object.fromEntries(values.map((v) => [v.custom_field_id, v.value])),
    conversations,
  }
}

/** Both contacts side by side, with the custom fields whose values differ. */
export async function mergePreview(workspaceId: string, targetId: string, sourceId: string): Promise<MergePreview> {
  if (!isUuid(targetId) || !isUuid(sourceId)) throw new MergeError('not_found')
  if (targetId === sourceId) throw new MergeError('same_contact')
  const db = tenantDb(workspaceId)
  const [target, source] = await Promise.all([side(db, targetId), side(db, sourceId)])
  if (!target || !source) throw new MergeError('not_found')
  const conflictIds = Object.keys(source.custom_values).filter(
    (f) => f in target.custom_values && (target.custom_values[f] ?? '') !== (source.custom_values[f] ?? ''),
  )
  const fields = conflictIds.length
    ? await db.custom_fields.findMany({ where: { id: { in: conflictIds } }, select: { id: true, field_name: true } })
    : []
  return { target, source, custom_conflicts: fields.map((f) => ({ id: f.id, name: f.field_name })) }
}

/** Parses the per-field choices sent by the browser / API (anything else = target). */
export function parseChoices(body: unknown): MergeChoices | null {
  if (body === undefined || body === null) return {}
  if (typeof body !== 'object' || Array.isArray(body)) return null
  const b = body as Record<string, unknown>
  const out: MergeChoices = {}
  if (b.fields !== undefined) {
    if (!b.fields || typeof b.fields !== 'object' || Array.isArray(b.fields)) return null
    out.fields = {}
    for (const [k, v] of Object.entries(b.fields as Record<string, unknown>)) {
      if (!MERGE_FIELDS.includes(k as MergeField) || (v !== 'source' && v !== 'target')) return null
      out.fields[k as MergeField] = v
    }
  }
  if (b.custom_values !== undefined) {
    if (!b.custom_values || typeof b.custom_values !== 'object' || Array.isArray(b.custom_values)) return null
    out.custom_values = {}
    for (const [k, v] of Object.entries(b.custom_values as Record<string, unknown>)) {
      if (!isUuid(k) || (v !== 'source' && v !== 'target')) return null
      out.custom_values[k] = v
    }
  }
  return out
}

/** The identity a chat of `contactId` on `channelType` talks to today (same rule as sending). */
function currentIdentity(ids: { id: string; contact_id: string; channel_type: string; external_id: string; created_at: string | Date | null }[], contactId: string, channelType: string) {
  const mine = ids
    .filter((i) => i.contact_id === contactId && i.channel_type === channelType)
    .sort((a, b) => (b.created_at ? Date.parse(String(b.created_at)) : 0) - (a.created_at ? Date.parse(String(a.created_at)) : 0))
  if (channelType === 'whatsapp') return mine.find((i) => !isBsuid(i.external_id)) ?? mine[0] ?? null
  return mine[0] ?? null
}

export interface MergeResult {
  contact: { id: string; name: string | null; phone: string | null; email: string | null; company: string | null; avatar_url: string | null }
  moved: Record<string, number>
}

/**
 * Merges `sourceId` into `targetId` (both of `workspaceId`) and deletes the
 * source. Throws MergeError for unknown / equal contacts.
 */
export async function mergeContacts(
  workspaceId: string,
  input: { targetId: string; sourceId: string; choices?: MergeChoices; actorUserId?: string | null },
): Promise<MergeResult> {
  const { targetId, sourceId } = input
  if (!isUuid(targetId) || !isUuid(sourceId)) throw new MergeError('not_found')
  if (targetId === sourceId) throw new MergeError('same_contact')
  const choices = input.choices ?? {}
  const db = tenantDb(workspaceId)

  return db.$transaction(
    async (tx: Tx) => {
      // Locks both rows (raw SQL is not scoped: the workspace goes in by hand).
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.contacts
         WHERE workspace_id = ${workspaceId}::uuid AND id IN (${targetId}::uuid, ${sourceId}::uuid)
         FOR UPDATE`
      if (locked.length !== 2) throw new MergeError('not_found')
      const [target, source] = await Promise.all([
        tx.contacts.findFirst({ where: { id: targetId }, select: CONTACT_SELECT }),
        tx.contacts.findFirst({ where: { id: sourceId }, select: CONTACT_SELECT }),
      ])
      if (!target || !source) throw new MergeError('not_found')
      const moved: Record<string, number> = {}
      const both = { in: [targetId, sourceId] }

      // Chats: one per account. When both contacts have an account on the
      // same network, each chat is pinned to the account it talks to, so
      // replies and new messages keep going to the right one.
      const identities = await tx.contact_identities.findMany({
        where: { contact_id: both },
        select: { id: true, contact_id: true, channel_type: true, external_id: true, created_at: true },
      })
      const types = (cid: string) => new Set(identities.filter((i) => i.contact_id === cid).map((i) => i.channel_type))
      const sourceTypes = types(sourceId)
      const shared = [...types(targetId)].filter((t) => sourceTypes.has(t))
      if (shared.length) {
        const convs = await tx.conversations.findMany({
          where: { contact_id: both, contact_identity_id: null, channel_type: { in: shared } },
          select: { id: true, contact_id: true, channel_type: true },
        })
        for (const c of convs) {
          const identity = currentIdentity(identities, c.contact_id, c.channel_type!)
          if (identity) await tx.conversations.updateMany({ where: { id: c.id }, data: { contact_identity_id: identity.id } })
        }
      }
      const movedConversations = await tx.conversations.findMany({ where: { contact_id: sourceId }, select: { id: true } })
      moved.conversations = (await tx.conversations.updateMany({ where: { contact_id: sourceId }, data: { contact_id: targetId } })).count
      moved.contact_identities = (await tx.contact_identities.updateMany({ where: { contact_id: sourceId }, data: { contact_id: targetId } })).count

      // Tags: the union.
      const targetTags = (await tx.contact_tags.findMany({ where: { contact_id: targetId }, select: { tag_id: true } })).map((t) => t.tag_id)
      await tx.contact_tags.deleteMany({ where: { contact_id: sourceId, tag_id: { in: targetTags } } })
      moved.contact_tags = (await tx.contact_tags.updateMany({ where: { contact_id: sourceId }, data: { contact_id: targetId } })).count

      // Custom values: the target's wins on a conflict unless the source's was chosen.
      const targetValues = (await tx.contact_custom_values.findMany({ where: { contact_id: targetId }, select: { custom_field_id: true } })).map((v) => v.custom_field_id)
      const preferSource = targetValues.filter((f) => choices.custom_values?.[f] === 'source')
      const sourceHas = new Set(
        (await tx.contact_custom_values.findMany({ where: { contact_id: sourceId, custom_field_id: { in: preferSource } }, select: { custom_field_id: true } })).map((v) => v.custom_field_id),
      )
      const replaced = preferSource.filter((f) => sourceHas.has(f))
      if (replaced.length) await tx.contact_custom_values.deleteMany({ where: { contact_id: targetId, custom_field_id: { in: replaced } } })
      const keepTarget = targetValues.filter((f) => !replaced.includes(f))
      await tx.contact_custom_values.deleteMany({ where: { contact_id: sourceId, custom_field_id: { in: keepTarget } } })
      moved.contact_custom_values = (await tx.contact_custom_values.updateMany({ where: { contact_id: sourceId }, data: { contact_id: targetId } })).count

      // Lead profile (one per contact): the target's, completed with the source's.
      const [tLead, sLead] = await Promise.all([
        tx.lead_profiles.findFirst({ where: { contact_id: targetId } }),
        tx.lead_profiles.findFirst({ where: { contact_id: sourceId } }),
      ])
      if (tLead && sLead) {
        const fill: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(sLead)) {
          if (['id', 'workspace_id', 'contact_id', 'created_at', 'updated_at'].includes(k)) continue
          const cur = (tLead as Record<string, unknown>)[k]
          const empty = cur === null || (Array.isArray(cur) && cur.length === 0) || cur === 'unknown'
          if (empty && v !== null && !(Array.isArray(v) && v.length === 0) && v !== 'unknown') fill[k] = v
        }
        if (Array.isArray(sLead.zones)) fill.zones = [...new Set([...tLead.zones, ...sLead.zones])]
        if (Array.isArray(sLead.property_types)) fill.property_types = [...new Set([...tLead.property_types, ...sLead.property_types])]
        if (sLead.score > tLead.score) Object.assign(fill, { score: sLead.score, temperature: sLead.temperature })
        await tx.lead_profiles.updateMany({ where: { id: tLead.id }, data: fill as Prisma.lead_profilesUpdateManyMutationInput })
        const targetAlerts = (await tx.lead_property_alerts.findMany({ where: { lead_profile_id: tLead.id }, select: { product_id: true } })).map((a) => a.product_id)
        await tx.lead_property_alerts.deleteMany({ where: { lead_profile_id: sLead.id, product_id: { in: targetAlerts } } })
        await tx.lead_property_alerts.updateMany({ where: { lead_profile_id: sLead.id }, data: { lead_profile_id: tLead.id } })
        await tx.lead_profiles.deleteMany({ where: { id: sLead.id } })
        moved.lead_profiles = 1
      } else {
        moved.lead_profiles = (await tx.lead_profiles.updateMany({ where: { contact_id: sourceId }, data: { contact_id: targetId } })).count
      }

      // Flow runs: one active run per contact; the target's keeps running.
      const targetActive = await tx.flow_runs.count({ where: { contact_id: targetId, status: 'active' } })
      if (targetActive) {
        await tx.flow_runs.updateMany({ where: { contact_id: sourceId, status: 'active' }, data: { status: 'paused_by_agent' } })
      }
      moved.flow_runs = (await tx.flow_runs.updateMany({ where: { contact_id: sourceId }, data: { contact_id: targetId } })).count

      for (const model of PLAIN_MODELS) {
        const delegate = tx[model] as unknown as { updateMany(a: unknown): Promise<{ count: number }> }
        moved[model] = (await delegate.updateMany({ where: { contact_id: sourceId }, data: { contact_id: targetId } })).count
      }

      // The contact's own fields.
      const data: Record<string, string | null> = {}
      for (const f of MERGE_FIELDS) {
        const pick = choices.fields?.[f] ?? defaultPick(target[f], source[f])
        if (pick === 'source') data[f] = source[f]
      }
      const now = new Date()
      await tx.contacts.updateMany({ where: { id: targetId }, data: { ...data, updated_at: now } })

      // Trail: a note on the contact and a line in each of its chats.
      const sourceLabel = source.name || source.phone || source.email || sourceId.slice(0, 8)
      const identityList = identities.filter((i) => i.contact_id === sourceId).map((i) => `${i.channel_type} ${i.external_id}`)
      await tx.contact_notes.create({
        data: {
          workspace_id: workspaceId,
          contact_id: targetId,
          user_id: input.actorUserId ?? null,
          note_text: `Contacto unido con «${sourceLabel}»${source.phone ? ` (${source.phone})` : ''}${identityList.length ? ` · cuentas: ${identityList.join(', ')}` : ''}`.slice(0, 2000),
        },
      })
      const conversations = await tx.conversations.findMany({ where: { contact_id: targetId }, select: { id: true } })
      const fromSource = new Set(movedConversations.map((c) => c.id))
      if (conversations.length) {
        await tx.conversation_events.createMany({
          data: conversations.map((c) => ({
            workspace_id: workspaceId,
            conversation_id: c.id,
            type: 'contact_merged',
            from_user: input.actorUserId ?? null,
            data: { source_id: sourceId, source_name: sourceLabel, target_id: targetId, target_name: target.name, moved: fromSource.has(c.id) },
            created_at: now,
          })),
        })
      }

      await tx.contacts.deleteMany({ where: { id: sourceId } })
      const contact = await tx.contacts.findFirstOrThrow({ where: { id: targetId }, select: { id: true, name: true, phone: true, email: true, company: true, avatar_url: true } })
      return { contact, moved }
    },
    { timeout: 30_000 },
  )
}
