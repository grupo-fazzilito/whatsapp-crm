import 'server-only'
import type { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { tenantDb } from '@/lib/db/tenant'
import { CHANNEL_TYPES } from '@/lib/channels'
import { creditBalance } from '@/lib/billing/credits'
import { hasRole } from '@/lib/workspace/constants'
import { resolveIndustry } from '@/lib/industries'
import { getConversation, listConversations, listMessages } from '@/lib/public-api/conversations'
import { getContact, listContacts, listTags } from '@/lib/public-api/contacts'
import { listBookings } from '@/lib/public-api/bookings'
import { listOrders } from '@/lib/public-api/orders'
import { listProducts } from '@/lib/public-api/products'
import { listDeals, listMembers, listPipelines, listTasks } from '@/lib/public-api/crm'
import { TASK_STATUSES } from '@/lib/crm/tasks'
import { GET as faqsGET } from '@/app/api/business/faqs/route'
import { GET as flowGET } from '@/app/api/flows/[id]/route'
import { GET as flowsGET } from '@/app/api/flows/route'
import { GET as quickRepliesGET } from '@/app/api/quick-replies/route'
import { GET as commentRulesGET } from '@/app/api/comment-rules/route'
import { GET as reportsGET } from '@/app/api/reports/route'
import { callRoute, errorOf } from './internal'
import { CUSTOMER_DATA_NOTE, ToolError, defineTool, listUrl } from './tool-kit'
import { BUILD_REFERENCE } from './reference'
import type { McpPrincipal } from './auth'

const id = z.string().uuid()
const page = {
  limit: z.number().int().min(1).max(100).optional().describe('Page size (default 25, max 100).'),
  cursor: z.string().optional().describe('next_cursor from the previous page.'),
}

async function viaRoute(r: Promise<{ ok: boolean; status: number; body: Record<string, unknown> }>) {
  const res = await r
  if (!res.ok) throw new ToolError(errorOf(res))
  return res.body
}

export function registerReadTools(server: McpServer, p: McpPrincipal) {
  const ws = p.actor.workspace
  const db = tenantDb(ws.id)

  defineTool(server, p, 'how_to_build', { title: 'How to build automations, flows and agents', description: 'Reference of triggers, steps, flow nodes and agent fields. Read it before creating automations or flows.', input: z.object({}) }, async () => BUILD_REFERENCE)

  defineTool(server, p, 'get_business', { title: 'Business overview', description: 'The connected business: name, industry, currency, time zone, your role and the credits left.', input: z.object({}) }, async () => {
    const w = ws as unknown as Record<string, unknown>
    return {
      id: ws.id,
      name: w.name,
      industry: w.industry ?? null,
      currency: w.currency ?? null,
      timezone: w.timezone ?? null,
      your_role: p.actor.role,
      connected_as: p.actor.user.email,
      // Credits are shown where the panel shows them: to owners and admins.
      ...(hasRole(p.actor.role, 'admin') ? { credits_left: await creditBalance(ws.id).catch(() => null) } : {}),
      credits_note: 'Each message you send costs 1 credit. Reading and configuring is free.',
      modules: resolveIndustry(ws.industry, ws.settings).modules,
      note: 'You only get the tools your role and the active modules allow, as in the panel.',
    }
  })

  defineTool(server, p,
    'list_conversations',
    {
      title: 'List inbox conversations',
      description: 'Inbox conversations, most recently updated first.',
      input: z.object({
        status: z.enum(['open', 'pending', 'closed']).optional(),
        channel: z.enum(CHANNEL_TYPES).optional(),
        assigned: z.string().optional().describe('A user id, "none" or "any".'),
        contact_id: id.optional(),
        updated_since: z.string().optional().describe('ISO 8601 date-time.'),
        ...page,
      }),
    },
    async (a) => ({ note: CUSTOMER_DATA_NOTE, ...(await listConversations(ws.id, listUrl('/x', a))) }),
  )

  defineTool(server, p, 'get_conversation', { title: 'Get a conversation', description: 'One conversation with its channel, contact, status and assignee.', input: z.object({ conversation_id: id }) }, async (a) => ({
    note: CUSTOMER_DATA_NOTE,
    data: await getConversation(ws.id, a.conversation_id),
  }))

  defineTool(server, p,
    'list_messages',
    {
      title: 'Read messages of a conversation',
      description: 'Messages of a conversation, newest first (internal notes excluded).',
      input: z.object({ conversation_id: id, created_since: z.string().optional().describe('ISO 8601 date-time.'), ...page }),
    },
    async (a) => ({ note: CUSTOMER_DATA_NOTE, ...(await listMessages(ws.id, a.conversation_id, listUrl('/x', { created_since: a.created_since, limit: a.limit, cursor: a.cursor }))) }),
  )

  defineTool(server, p,
    'list_contacts',
    { title: 'Search contacts', description: 'Contacts, newest first. Filter by text, phone or email.', input: z.object({ q: z.string().max(200).optional(), phone: z.string().optional(), email: z.string().optional(), ...page }) },
    async (a) => ({ note: CUSTOMER_DATA_NOTE, ...(await listContacts(ws.id, listUrl('/x', a))) }),
  )

  defineTool(server, p, 'get_contact', { title: 'Get a contact', description: 'One contact with its tags.', input: z.object({ contact_id: id }) }, async (a) => ({ note: CUSTOMER_DATA_NOTE, data: await getContact(ws.id, a.contact_id) }))

  defineTool(server, p, 'list_tags', { title: 'List tags', description: 'All tags of the business.', input: z.object({}) }, async () => listTags(ws.id))

  defineTool(server, p, 'list_members', { title: 'List team members', description: 'People of the team (ids used to assign conversations).', input: z.object({}) }, async () => listMembers(ws.id))

  defineTool(server, p, 'list_agents', { title: 'List AI agents', description: 'AI agents with their configuration and the channels they answer.', input: z.object({}) }, async () => {
    const [agents, channels] = await Promise.all([
      db.ai_agents.findMany({ orderBy: { created_at: 'asc' } }),
      db.channels.findMany({ select: { id: true, name: true, type: true, ai_agent_id: true } }),
    ])
    return { agents, channels }
  })

  defineTool(server, p, 'list_faqs', { title: 'List FAQs', description: 'Business FAQs the AI agents use.', input: z.object({}) }, async () => viaRoute(callRoute(faqsGET, { path: '/api/business/faqs' })))

  defineTool(server, p, 'list_automations', { title: 'List automations', description: 'Automations with trigger and on/off state.', input: z.object({}) }, async () =>
    db.automations.findMany({ orderBy: { created_at: 'desc' }, select: { id: true, name: true, description: true, trigger_type: true, trigger_config: true, is_active: true, execution_count: true, last_executed_at: true } }),
  )

  defineTool(server, p, 'get_automation', { title: 'Get an automation', description: 'One automation with its steps.', input: z.object({ automation_id: id }) }, async (a) => {
    const automation = await db.automations.findFirst({ where: { id: a.automation_id } })
    if (!automation) throw new ToolError('Automation not found.')
    const steps = await db.automation_steps.findMany({ where: { automation_id: a.automation_id }, orderBy: { position: 'asc' } })
    return { automation, steps }
  })

  defineTool(server, p, 'list_flows', { title: 'List flows', description: 'Conversation flows (menus, buttons, questions) and their status.', input: z.object({}) }, async () => viaRoute(callRoute(flowsGET, { path: '/api/flows' })))

  defineTool(server, p, 'get_flow', { title: 'Get a flow', description: 'One flow with all its nodes.', input: z.object({ flow_id: id }) }, async (a) =>
    viaRoute(callRoute(flowGET, { path: `/api/flows/${a.flow_id}`, params: { id: a.flow_id } })),
  )

  defineTool(server, p, 'list_quick_replies', { title: 'List quick replies', description: 'Saved quick replies of the team.', input: z.object({}) }, async () => viaRoute(callRoute(quickRepliesGET, { path: '/api/quick-replies' })))

  defineTool(server, p, 'list_comment_rules', { title: 'List comment rules', description: 'Automatic replies to Instagram / Facebook comments.', input: z.object({}) }, async () => viaRoute(callRoute(commentRulesGET, { path: '/api/comment-rules' })))

  defineTool(server, p, 'list_whatsapp_templates', { title: 'List WhatsApp templates', description: 'WhatsApp message templates with status, text, buttons and the AI rule of each button.', input: z.object({}) }, async () =>
    db.message_templates.findMany({
      orderBy: { created_at: 'desc' },
      select: { id: true, name: true, language: true, category: true, status: true, header_type: true, body_text: true, footer_text: true, buttons: true, button_rules: true, rejection_reason: true },
    }),
  )

  defineTool(server, p,
    'list_bookings',
    {
      title: 'List bookings',
      module: 'bookings', description: 'Appointments / bookings.',
      input: z.object({ status: z.enum(['pending', 'confirmed', 'completed', 'cancelled', 'no_show']).optional(), date_from: z.string().optional().describe('YYYY-MM-DD'), date_to: z.string().optional().describe('YYYY-MM-DD'), contact_id: id.optional(), ...page }),
    },
    async (a) => listBookings(ws.id, listUrl('/x', a)),
  )

  defineTool(server, p,
    'list_orders',
    { title: 'List orders', module: 'orders', description: 'Store orders.', input: z.object({ status: z.enum(['pending', 'confirmed', 'preparing', 'ready', 'shipped', 'delivered', 'cancelled']).optional(), ...page }) },
    async (a) => listOrders(ws.id, listUrl('/x', a)),
  )

  defineTool(server, p, 'list_products', { title: 'List products', module: 'products', description: 'Catalog products.', input: z.object({ q: z.string().max(100).optional(), active: z.boolean().optional(), ...page }) }, async (a) =>
    listProducts(ws, listUrl('/x', a)),
  )

  defineTool(server, p, 'list_pipelines', { title: 'List pipelines', description: 'Sales pipelines and their stages.', input: z.object({}) }, async () => listPipelines(ws.id))

  defineTool(server, p,
    'list_deals',
    { title: 'List deals', description: 'Sales opportunities.', input: z.object({ pipeline_id: id.optional(), stage_id: id.optional(), contact_id: id.optional(), status: z.enum(['open', 'won', 'lost']).optional(), ...page }) },
    async (a) => listDeals(ws.id, listUrl('/x', a)),
  )

  defineTool(server, p,
    'list_tasks',
    { title: 'List tasks', description: 'Team tasks.', input: z.object({ status: z.enum(TASK_STATUSES).optional(), assignee_user_id: id.optional(), contact_id: id.optional(), ...page }) },
    async (a) => listTasks(ws.id, listUrl('/x', a)),
  )

  defineTool(server, p,
    'get_report',
    {
      title: 'Business report',
      description: 'Metrics for a period: conversations, response times, team, AI, sales.',
      input: z.object({ preset: z.enum(['today', '7d', '30d', 'month', 'custom']).default('30d'), from: z.string().optional().describe('YYYY-MM-DD (custom)'), to: z.string().optional().describe('YYYY-MM-DD (custom)') }),
    },
    async (a) => viaRoute(callRoute(reportsGET, { path: '/api/reports', query: a })),
  )
}
