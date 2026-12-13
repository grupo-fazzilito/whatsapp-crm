import 'server-only'
import type { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { tenantDb } from '@/lib/db/tenant'
import { sendConversationMessage } from '@/lib/public-api/conversations'
import { addTag, createContact, removeTag, updateContact } from '@/lib/public-api/contacts'
import { createDeal, createTask, updateDeal } from '@/lib/public-api/crm'
import { TASK_PRIORITIES } from '@/lib/crm/tasks'
import { MergeError, mergeContacts } from '@/lib/crm/merge'
import { POST as agentsPOST } from '@/app/api/agents/route'
import { PATCH as agentPATCH } from '@/app/api/agents/[id]/route'
import { POST as faqsPOST } from '@/app/api/business/faqs/route'
import { PATCH as faqPATCH } from '@/app/api/business/faqs/[id]/route'
import { POST as automationsPOST } from '@/app/api/automations/route'
import { PATCH as automationPATCH } from '@/app/api/automations/[id]/route'
import { POST as flowsPOST } from '@/app/api/flows/route'
import { PUT as flowPUT, DELETE as flowDELETE } from '@/app/api/flows/[id]/route'
import { POST as flowActivatePOST } from '@/app/api/flows/[id]/activate/route'
import { POST as quickRepliesPOST } from '@/app/api/quick-replies/route'
import { POST as commentRulesPOST } from '@/app/api/comment-rules/route'
import { PUT as buttonRulesPUT } from '@/app/api/whatsapp/templates/[id]/button-rules/route'
import { PATCH as conversationPATCH } from '@/app/api/conversations/[id]/route'
import { POST as tagsPOST } from '@/app/api/tags/route'
import { PATCH as tagPATCH } from '@/app/api/tags/[id]/route'
import { POST as pipelinesPOST } from '@/app/api/pipelines/route'
import { POST as teamsPOST } from '@/app/api/teams/route'
import { POST as productsPOST } from '@/app/api/catalog/products/route'
import { callRoute, errorOf, type InternalResult } from './internal'
import { ToolError, apiContextOf, defineTool } from './tool-kit'
import { logActivity, restoreData, type UndoModel } from './activity'
import type { McpPrincipal } from './auth'
import { TAGS_FORBIDDEN, canManageTags } from '@/lib/workspace/sections'

const id = z.string().uuid()

function must<T>(r: InternalResult<T>): T {
  if (!r.ok) throw new ToolError(errorOf(r as InternalResult))
  return r.body
}

const agentFields = {
  description: z.string().max(20000).nullable().optional(),
  persona: z.string().max(20000).nullable().optional(),
  tone: z.enum(['friendly', 'professional', 'formal', 'playful', 'empathetic', 'concise', 'polite']).optional(),
  instructions: z.string().max(20000).nullable().optional().describe("The agent's own rules: how it answers, what it must and must not do."),
  language: z.enum(['auto', 'es', 'en']).optional(),
  greeting_message: z.string().max(20000).nullable().optional(),
  after_hours_message: z.string().max(20000).nullable().optional(),
  escalation_keywords: z.array(z.string().max(100)).max(100).optional(),
  business_hours_only: z.boolean().optional(),
  enabled: z.boolean().optional(),
  training_context: z.string().max(5000).nullable().optional().describe('Business knowledge for this agent (max 5000 chars).'),
  handover_mode: z.enum(['auto', 'member', 'team']).optional(),
  handover_user_id: id.nullable().optional(),
  handover_team_id: id.nullable().optional(),
  crm_actions: z.boolean().optional(),
}

const stepSchema: z.ZodType<unknown> = z.lazy(() =>
  z.object({
    step_type: z.string(),
    step_config: z.record(z.string(), z.unknown()),
    branches: z.object({ yes: z.array(stepSchema).optional(), no: z.array(stepSchema).optional() }).optional(),
  }),
)

export function registerWriteTools(server: McpServer, p: McpPrincipal) {
  const ws = p.actor.workspace
  const db = tenantDb(ws.id)

  /** Snapshot of the fields an update will change, for its undo. */
  async function snapshot(model: UndoModel, rowId: string, changed: string[]) {
    const m = (db as unknown as Record<UndoModel, { findFirst: (a: unknown) => Promise<Record<string, unknown> | null> }>)[model]
    const before = await m.findFirst({ where: { id: rowId } })
    if (!before) throw new ToolError('Not found.')
    return restoreData(model, before, changed)
  }

  // ---------------- Inbox ----------------

  defineTool(server, p,
    'reply_to_conversation',
    {
      title: 'Reply to a conversation',
      description:
        'Sends a message to the customer in the conversation (WhatsApp, Instagram, Messenger...). Costs 1 credit per message. Free text only within the 24 h window on WhatsApp; otherwise send an approved template (type "template").',
      write: true,
      external: true,
      input: z.object({
        conversation_id: id,
        type: z.enum(['text', 'media', 'template']).default('text'),
        text: z.string().max(4096).optional().describe('For type "text".'),
        media_type: z.enum(['image', 'video', 'audio', 'document']).optional(),
        url: z.string().url().optional().describe('Public https URL of the file (type "media").'),
        caption: z.string().max(1024).optional(),
        filename: z.string().max(200).optional(),
        template_name: z.string().max(512).optional(),
        language: z.string().max(20).optional(),
        params: z.array(z.string().max(1024)).max(20).optional().describe('Template variables in order.'),
      }),
    },
    async ({ conversation_id, ...body }) => {
      // Charges 1 credit (mcp_reply) and refuses without credits.
      const sent = await sendConversationMessage(apiContextOf(p), conversation_id, body, { source: 'mcp', senderUserId: p.actor.user.id })
      await logActivity(p, { tool: 'reply_to_conversation', summary: `Mensaje enviado: ${(body.text ?? body.template_name ?? body.caption ?? body.type).slice(0, 160)}`, targetType: 'conversation', targetId: conversation_id })
      return sent
    },
  )

  defineTool(server, p,
    'update_conversation',
    {
      title: 'Update a conversation',
      description: 'Change status (open/pending/closed = resolved), priority, assignee, team or AI agent; pause or resume the AI.',
      write: true,
      input: z.object({
        conversation_id: id,
        status: z.enum(['open', 'pending', 'closed']).optional(),
        priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
        assigned_agent_id: id.nullable().optional().describe('User id from list_members; null unassigns.'),
        team_id: id.nullable().optional(),
        ai_agent_id: id.nullable().optional(),
        ai_paused_until: z.enum(['pause', 'resume']).optional(),
      }),
    },
    async ({ conversation_id, ...body }) => {
      const res = must(await callRoute(conversationPATCH, { method: 'PATCH', path: `/api/conversations/${conversation_id}`, params: { id: conversation_id }, body }))
      await logActivity(p, { tool: 'update_conversation', summary: `Conversación actualizada: ${Object.keys(body).join(', ')}`, targetType: 'conversation', targetId: conversation_id })
      return res
    },
  )

  // ---------------- Contacts ----------------

  defineTool(server, p,
    'create_contact',
    { title: 'Create a contact', description: 'New contact (phone in international format).', write: true, input: z.object({ name: z.string().max(200).optional(), phone: z.string().max(40).optional(), email: z.string().max(200).optional(), company: z.string().max(200).optional(), tags: z.array(z.string().max(50)).max(20).optional() }) },
    async (a) => {
      const c = await createContact(ws.id, a)
      await logActivity(p, { tool: 'create_contact', summary: `Contacto creado: ${a.name ?? a.phone ?? a.email ?? ''}`, targetType: 'contact', targetId: (c as { id?: string }).id })
      return c
    },
  )

  defineTool(server, p,
    'update_contact',
    { title: 'Update a contact', description: 'Change name, phone, email or company.', write: true, input: z.object({ contact_id: id, name: z.string().max(200).optional(), phone: z.string().max(40).optional(), email: z.string().max(200).optional(), company: z.string().max(200).optional() }) },
    async ({ contact_id, ...body }) => {
      const c = await updateContact(ws.id, contact_id, body)
      await logActivity(p, { tool: 'update_contact', summary: `Contacto actualizado: ${Object.keys(body).join(', ')}`, targetType: 'contact', targetId: contact_id })
      return c
    },
  )

  defineTool(server, p,
    'tag_contact',
    { title: 'Tag a contact', description: 'Adds a tag (by id, or by name: created if missing) to a contact. To only create a tag, use create_tag.', write: true, input: z.object({ contact_id: id, tag_id: id.optional(), name: z.string().max(50).optional(), color: z.string().max(20).optional() }) },
    async ({ contact_id, ...tag }) => {
      if (!tag.tag_id && !tag.name) throw new ToolError('Send tag_id or name.')
      // A new tag by name needs the tags permission; an existing one any member may apply.
      if (!tag.tag_id && !canManageTags(p.actor.role, p.actor.sections)) {
        const existing = await tenantDb(ws.id).tags.findFirst({ select: { id: true }, where: { name: { equals: tag.name!.trim().slice(0, 50), mode: 'insensitive' } } })
        if (!existing) throw new ToolError(TAGS_FORBIDDEN)
        tag.tag_id = existing.id
      }
      const r = await addTag(ws.id, contact_id, tag)
      await logActivity(p, { tool: 'tag_contact', summary: `Etiqueta agregada: ${tag.name ?? tag.tag_id}`, targetType: 'contact', targetId: contact_id })
      return r
    },
  )

  defineTool(server, p, 'untag_contact', { title: 'Remove a tag', description: 'Removes a tag from a contact.', write: true, input: z.object({ contact_id: id, tag_id: id }) }, async (a) => {
    await removeTag(ws.id, a.contact_id, a.tag_id)
    await logActivity(p, { tool: 'untag_contact', summary: 'Etiqueta quitada', targetType: 'contact', targetId: a.contact_id })
    return { ok: true }
  })

  // ---------------- Standalone setup (no contact or conversation needed) ----------------

  const color = z.string().regex(/^#[0-9a-f]{3,8}$/i).optional().describe('Hex color, e.g. #22c55e.')

  defineTool(server, p,
    'create_tag',
    {
      title: 'Create a tag',
      description: 'New tag for the business, to use later on contacts and conversations. No contact needed.',
      write: true,
      input: z.object({ name: z.string().min(1).max(100), color, ai_hint: z.string().max(300).optional().describe('When the AI agent should apply it.') }),
    },
    async (a) => {
      const { tag } = must(await callRoute<{ tag: { id: string } }>(tagsPOST, { method: 'POST', path: '/api/tags', body: a }))
      await logActivity(p, { tool: 'create_tag', summary: `Etiqueta creada: ${a.name}`, targetType: 'tag', targetId: tag.id, undo: { kind: 'delete', model: 'tags', id: tag.id } })
      return { tag }
    },
  )

  defineTool(server, p,
    'update_tag',
    { title: 'Update a tag', description: "Rename a tag or change its color or AI hint.", write: true, input: z.object({ tag_id: id, name: z.string().min(1).max(100).optional(), color, ai_hint: z.string().max(300).optional() }) },
    async ({ tag_id, ...body }) => {
      const res = must(await callRoute(tagPATCH, { method: 'PATCH', path: `/api/tags/${tag_id}`, params: { id: tag_id }, body }))
      await logActivity(p, { tool: 'update_tag', summary: `Etiqueta editada: ${body.name ?? tag_id}`, targetType: 'tag', targetId: tag_id })
      return res
    },
  )

  defineTool(server, p,
    'create_pipeline',
    {
      title: 'Create a pipeline',
      description: 'New sales pipeline with its stages in order (e.g. Nuevo, Cotizado, Ganado). Deals are added later.',
      write: true,
      role: 'admin',
      input: z.object({ name: z.string().min(1).max(200), stages: z.array(z.object({ name: z.string().min(1).max(200), color })).max(20).optional() }),
    },
    async (a) => {
      const { pipeline } = must(await callRoute<{ pipeline: { id: string } }>(pipelinesPOST, { method: 'POST', path: '/api/pipelines', body: a }))
      await logActivity(p, { tool: 'create_pipeline', summary: `Embudo creado: ${a.name}`, targetType: 'pipeline', targetId: pipeline.id, undo: { kind: 'delete', model: 'pipelines', id: pipeline.id } })
      return { pipeline }
    },
  )

  defineTool(server, p,
    'create_team',
    {
      title: 'Create a team',
      description: 'New team of people (e.g. Ventas, Soporte) to route conversations to. Members are optional (ids from list_members).',
      write: true,
      role: 'admin',
      input: z.object({ name: z.string().min(1).max(80), description: z.string().max(300).optional(), member_ids: z.array(id).max(200).optional() }),
    },
    async (a) => {
      const { team } = must(await callRoute<{ team: { id: string } }>(teamsPOST, { method: 'POST', path: '/api/teams', body: a }))
      await logActivity(p, { tool: 'create_team', summary: `Equipo creado: ${a.name}`, targetType: 'team', targetId: team.id })
      return { team }
    },
  )

  defineTool(server, p,
    'create_product',
    {
      title: 'Create a product',
      description: 'New catalog product (price in the business currency). Photos and variants are added from the panel (Catálogo).',
      write: true,
      role: 'admin',
      module: 'products',
      input: z.object({
        name: z.string().min(1).max(200),
        price: z.number().min(0),
        description: z.string().max(5000).optional(),
        compare_at_price: z.number().min(0).optional().describe('Price before a discount.'),
        stock: z.number().int().min(0).optional().describe('Units in stock; omit when not tracked.'),
      }),
    },
    async (a) => {
      const product = { ...a, compare_at_price: a.compare_at_price ?? null, stock: a.stock ?? null, images: [], tags: [] }
      const { id: productId } = must(await callRoute<{ id: string }>(productsPOST, { method: 'POST', path: '/api/catalog/products', body: { product, variants: [] } }))
      await logActivity(p, { tool: 'create_product', summary: `Producto creado: ${a.name}`, targetType: 'product', targetId: productId })
      return { product: { id: productId, name: a.name, price: a.price } }
    },
  )

  defineTool(server, p,
    'merge_contacts',
    {
      title: 'Merge two contacts',
      description:
        "The same customer as two contacts (e.g. wrote from another Instagram account): moves everything of source_contact_id (chats, one per account; accounts, tags, custom fields, notes, deals, orders, bookings, tasks) to contact_id and deletes the source. Can't be undone. Fields default to contact_id's value (or the source's when contact_id has none).",
      write: true,
      input: z.object({
        contact_id: id.describe('The contact that stays.'),
        source_contact_id: id.describe('The contact merged in and deleted.'),
        fields: z.object({ name: z.enum(['source', 'target']).optional(), phone: z.enum(['source', 'target']).optional(), email: z.enum(['source', 'target']).optional(), company: z.enum(['source', 'target']).optional(), avatar_url: z.enum(['source', 'target']).optional() }).optional().describe("Which contact each field is taken from."),
        custom_values: z.record(id, z.enum(['source', 'target'])).optional().describe("custom_field_id → which value wins when both have one (default 'target')."),
      }),
    },
    async ({ contact_id, source_contact_id, fields, custom_values }) => {
      try {
        const r = await mergeContacts(ws.id, { targetId: contact_id, sourceId: source_contact_id, choices: { fields, custom_values }, actorUserId: p.actor.user.id })
        await logActivity(p, { tool: 'merge_contacts', summary: `Contacto unido: ${source_contact_id} → ${r.contact.name ?? contact_id}`, targetType: 'contact', targetId: contact_id })
        return r
      } catch (err) {
        if (err instanceof MergeError) throw new ToolError(err.code === 'not_found' ? 'Contact not found.' : 'Pick two different contacts.')
        throw err
      }
    },
  )

  // ---------------- AI agents & knowledge ----------------

  defineTool(server, p,
    'create_agent',
    { title: 'Create an AI agent', description: 'New AI agent. Assign it to a channel from the panel (Channels).', write: true, role: 'admin', input: z.object({ name: z.string().min(1).max(120), ...agentFields }) },
    async (a) => {
      const { agent } = must(await callRoute<{ agent: { id: string } }>(agentsPOST, { method: 'POST', path: '/api/agents', body: a }))
      await logActivity(p, { tool: 'create_agent', summary: `Agente creado: ${a.name}`, targetType: 'agent', targetId: agent.id, undo: { kind: 'delete', model: 'ai_agents', id: agent.id } })
      return { agent }
    },
  )

  defineTool(server, p,
    'update_agent',
    { title: 'Update an AI agent', description: "Change an agent's rules, tone, messages or knowledge. Applies at once; the team can undo it.", write: true, role: 'admin', input: z.object({ agent_id: id, name: z.string().min(1).max(120).optional(), ...agentFields }) },
    async ({ agent_id, ...body }) => {
      const changed = Object.keys(body)
      if (changed.length === 0) throw new ToolError('Nothing to update.')
      const before = await snapshot('ai_agents', agent_id, changed)
      const { agent } = must(await callRoute<{ agent: unknown }>(agentPATCH, { method: 'PATCH', path: `/api/agents/${agent_id}`, params: { id: agent_id }, body }))
      await logActivity(p, { tool: 'update_agent', summary: `Agente actualizado: ${changed.join(', ')}`, targetType: 'agent', targetId: agent_id, undo: { kind: 'restore', model: 'ai_agents', id: agent_id, data: before } })
      return { agent }
    },
  )

  defineTool(server, p,
    'create_faq',
    { title: 'Create a FAQ', description: 'Question and answer the AI agents use. ai_agent_ids limits it to some agents (empty = all).', write: true, role: 'admin', input: z.object({ question: z.string().min(1).max(1000), answer: z.string().min(1).max(5000), keywords: z.string().max(500).optional(), ai_agent_ids: z.array(id).optional() }) },
    async (a) => {
      const { faq } = must(await callRoute<{ faq: { id: string } }>(faqsPOST, { method: 'POST', path: '/api/business/faqs', body: a }))
      await logActivity(p, { tool: 'create_faq', summary: `Pregunta frecuente creada: ${a.question.slice(0, 120)}`, targetType: 'faq', targetId: faq.id, undo: { kind: 'delete', model: 'faqs', id: faq.id } })
      return { faq }
    },
  )

  defineTool(server, p,
    'update_faq',
    { title: 'Update a FAQ', description: 'Change a FAQ.', write: true, role: 'admin', input: z.object({ faq_id: id, question: z.string().min(1).max(1000).optional(), answer: z.string().min(1).max(5000).optional(), keywords: z.string().max(500).optional(), ai_agent_ids: z.array(id).optional() }) },
    async ({ faq_id, ...body }) => {
      const changed = Object.keys(body)
      if (changed.length === 0) throw new ToolError('Nothing to update.')
      const before = await snapshot('faqs', faq_id, changed)
      must(await callRoute(faqPATCH, { method: 'PATCH', path: `/api/business/faqs/${faq_id}`, params: { id: faq_id }, body }))
      await logActivity(p, { tool: 'update_faq', summary: `Pregunta frecuente actualizada: ${changed.join(', ')}`, targetType: 'faq', targetId: faq_id, undo: { kind: 'restore', model: 'faqs', id: faq_id, data: before } })
      return { ok: true }
    },
  )

  defineTool(server, p,
    'set_template_button_rules',
    {
      title: 'AI rules for template buttons',
      description: 'What the AI agent does when a customer presses each quick-reply button of a WhatsApp template. Keys = exact button text. Replaces the current rules.',
      write: true, role: 'admin',
      input: z.object({ template_id: id, rules: z.record(z.string(), z.string().max(2000)) }),
    },
    async (a) => {
      const before = await snapshot('message_templates', a.template_id, ['button_rules'])
      const res = must(await callRoute(buttonRulesPUT, { method: 'PUT', path: `/api/whatsapp/templates/${a.template_id}/button-rules`, params: { id: a.template_id }, body: { rules: a.rules } }))
      await logActivity(p, { tool: 'set_template_button_rules', summary: `Reglas de botones: ${Object.keys(a.rules).join(', ').slice(0, 200)}`, targetType: 'template', targetId: a.template_id, undo: { kind: 'restore', model: 'message_templates', id: a.template_id, data: before } })
      return res
    },
  )

  defineTool(server, p,
    'create_quick_reply',
    { title: 'Create a quick reply', description: 'Saved reply the team types with /shortcut.', write: true, input: z.object({ shortcut: z.string().min(1).max(32), title: z.string().min(1).max(100), body: z.string().min(1).max(4096), is_shared: z.boolean().optional() }) },
    async (a) => {
      const { quick_reply } = must(await callRoute<{ quick_reply: { id: string } }>(quickRepliesPOST, { method: 'POST', path: '/api/quick-replies', body: a }))
      await logActivity(p, { tool: 'create_quick_reply', summary: `Respuesta rápida creada: /${a.shortcut}`, targetType: 'quick_reply', targetId: quick_reply.id, undo: { kind: 'delete', model: 'quick_replies', id: quick_reply.id } })
      return { quick_reply }
    },
  )

  defineTool(server, p,
    'create_comment_rule',
    {
      title: 'Create a comment rule',
      description: 'Automatic reply to Instagram / Facebook comments (public reply and/or private message). A fixed reply is free; with ai_reply the AI writes the public reply from the comment and business info and costs credits per answered comment (fixed replies are its guide and fallback). On the free plan at most 2 automations, flows and comment rules can be active in total.',
      write: true, role: 'admin',
      input: z.object({ name: z.string().min(1).max(80), channel_id: id.optional(), post_id: z.string().max(128).optional(), keywords: z.array(z.string().max(60)).max(30).optional(), public_replies: z.array(z.string().max(2200)).max(10).optional(), private_message: z.string().max(2000).optional(), ai_reply: z.boolean().optional(), enabled: z.boolean().optional() }),
    },
    async (a) => {
      const { rule } = must(await callRoute<{ rule: { id: string } }>(commentRulesPOST, { method: 'POST', path: '/api/comment-rules', body: a }))
      await logActivity(p, { tool: 'create_comment_rule', summary: `Regla de comentarios creada: ${a.name}`, targetType: 'comment_rule', targetId: rule.id, undo: { kind: 'delete', model: 'comment_rules', id: rule.id } })
      return { rule }
    },
  )

  // ---------------- Automations & flows ----------------

  defineTool(server, p,
    'create_automation',
    {
      title: 'Create an automation',
      description: 'Trigger + steps (see how_to_build). is_active=true turns it on at once (validated). Steps that send messages or use AI cost credits when they run, as in the app.',
      write: true, role: 'admin',
      input: z.object({
        name: z.string().min(1).max(120),
        description: z.string().max(500).optional(),
        trigger_type: z.enum(['new_message_received', 'first_inbound_message', 'keyword_match', 'new_contact_created', 'conversation_assigned', 'tag_added', 'time_based', 'no_reply', 'origin_touch']),
        trigger_config: z.record(z.string(), z.unknown()).default({}),
        steps: z.array(stepSchema).max(50),
        is_active: z.boolean().default(false),
      }),
    },
    async (a) => {
      const res = must(await callRoute<{ automation: { id: string }; warnings?: unknown[] }>(automationsPOST, { method: 'POST', path: '/api/automations', body: a }))
      await logActivity(p, { tool: 'create_automation', summary: `Automatización creada${a.is_active ? ' y activada' : ''}: ${a.name}`, targetType: 'automation', targetId: res.automation.id, undo: { kind: 'delete', model: 'automations', id: res.automation.id } })
      return res
    },
  )

  defineTool(server, p, 'set_automation_active', { title: 'Turn an automation on/off', description: 'Activates (validated) or pauses an automation.', write: true, role: 'admin', input: z.object({ automation_id: id, is_active: z.boolean() }) }, async (a) => {
    const before = await snapshot('automations', a.automation_id, ['is_active'])
    const res = must(await callRoute(automationPATCH, { method: 'PATCH', path: `/api/automations/${a.automation_id}`, params: { id: a.automation_id }, body: { is_active: a.is_active } }))
    await logActivity(p, { tool: 'set_automation_active', summary: a.is_active ? 'Automatización activada' : 'Automatización pausada', targetType: 'automation', targetId: a.automation_id, undo: { kind: 'restore', model: 'automations', id: a.automation_id, data: before } })
    return res
  })

  defineTool(server, p,
    'create_flow',
    {
      title: 'Create a flow',
      description: 'Guided conversation with nodes (see how_to_build). activate=true publishes it (validated; the issues are returned if it cannot).',
      write: true, role: 'admin',
      input: z.object({
        name: z.string().min(1).max(120),
        description: z.string().max(500).optional(),
        trigger_type: z.enum(['keyword', 'first_inbound_message', 'manual']),
        trigger_config: z.record(z.string(), z.unknown()).default({}),
        nodes: z.array(z.object({ node_key: z.string().min(1).max(64), node_type: z.string(), config: z.record(z.string(), z.unknown()) })).min(2).max(100),
        activate: z.boolean().default(false),
      }),
    },
    async (a) => {
      const { flow } = must(await callRoute<{ flow: { id: string } }>(flowsPOST, { method: 'POST', path: '/api/flows', body: { name: a.name, description: a.description, trigger_type: a.trigger_type, trigger_config: a.trigger_config } }))
      const nodes = a.nodes.map((n, i) => ({ ...n, position_x: 0, position_y: i * 160 }))
      const put = await callRoute(flowPUT, { method: 'PUT', path: `/api/flows/${flow.id}`, params: { id: flow.id }, body: { entry_node_id: 'start', nodes } })
      if (!put.ok) {
        await callRoute(flowDELETE, { method: 'DELETE', path: `/api/flows/${flow.id}`, params: { id: flow.id } })
        throw new ToolError(errorOf(put))
      }
      let activation: unknown = null
      if (a.activate) {
        const act = await callRoute(flowActivatePOST, { method: 'POST', path: `/api/flows/${flow.id}/activate`, params: { id: flow.id }, body: { status: 'active' } })
        activation = act.ok ? 'active' : { saved_as_draft: true, issues: act.body }
      }
      await logActivity(p, { tool: 'create_flow', summary: `Flujo creado${activation === 'active' ? ' y activado' : ''}: ${a.name}`, targetType: 'flow', targetId: flow.id, undo: { kind: 'delete', model: 'flows', id: flow.id } })
      return { flow_id: flow.id, status: activation === 'active' ? 'active' : 'draft', activation }
    },
  )

  defineTool(server, p, 'set_flow_status', { title: 'Publish / pause a flow', description: 'active (validated), draft or archived.', write: true, role: 'admin', input: z.object({ flow_id: id, status: z.enum(['draft', 'active', 'archived']) }) }, async (a) => {
    const before = await snapshot('flows', a.flow_id, ['status'])
    const res = must(await callRoute(flowActivatePOST, { method: 'POST', path: `/api/flows/${a.flow_id}/activate`, params: { id: a.flow_id }, body: { status: a.status } }))
    await logActivity(p, { tool: 'set_flow_status', summary: `Flujo: ${a.status}`, targetType: 'flow', targetId: a.flow_id, undo: { kind: 'restore', model: 'flows', id: a.flow_id, data: before } })
    return res
  })

  // ---------------- CRM ----------------

  defineTool(server, p,
    'create_task',
    { title: 'Create a task', description: 'Task for the team.', write: true, input: z.object({ title: z.string().min(1).max(300), description: z.string().max(5000).optional(), due_at: z.string().optional().describe('ISO 8601'), priority: z.enum(TASK_PRIORITIES).optional(), assignee_user_id: id.optional(), contact_id: id.optional(), conversation_id: id.optional(), deal_id: id.optional() }) },
    async (a) => {
      const r = await createTask(apiContextOf(p), a)
      await logActivity(p, { tool: 'create_task', summary: `Tarea creada: ${a.title}`, targetType: 'task' })
      return r
    },
  )

  defineTool(server, p,
    'create_deal',
    { title: 'Create a deal', description: 'Sales opportunity in a pipeline.', write: true, input: z.object({ pipeline_id: id, stage_id: id.optional(), title: z.string().min(1).max(200), value: z.number().min(0).optional(), contact_id: id.optional(), conversation_id: id.optional(), assigned_to: id.optional(), notes: z.string().max(5000).optional(), expected_close_date: z.string().optional().describe('YYYY-MM-DD') }) },
    async (a) => {
      const r = await createDeal(apiContextOf(p), a)
      await logActivity(p, { tool: 'create_deal', summary: `Oportunidad creada: ${a.title}`, targetType: 'deal' })
      return r
    },
  )

  defineTool(server, p,
    'update_deal',
    { title: 'Update a deal', description: 'Move stage, change value, mark won/lost.', write: true, input: z.object({ deal_id: id, title: z.string().max(200).optional(), value: z.number().min(0).optional(), stage_id: id.optional(), status: z.enum(['open', 'won', 'lost']).optional(), lost_reason: z.string().max(200).optional(), notes: z.string().max(5000).optional(), assigned_to: id.optional(), expected_close_date: z.string().optional() }) },
    async ({ deal_id, ...body }) => {
      const r = await updateDeal(apiContextOf(p), deal_id, body)
      await logActivity(p, { tool: 'update_deal', summary: `Oportunidad actualizada: ${Object.keys(body).join(', ')}`, targetType: 'deal', targetId: deal_id })
      return r
    },
  )
}
