// Client-safe: which panel sections a member may open. Owners and admins see
// and manage everything. An agent sees the sections ticked for them (null =
// every section to see, none of the settings), and may also be given
// settings that are otherwise for admins only (templates, tags, business
// setup...). Their profile, Support and the welcome page are always open.
import type { WorkspaceRole } from './constants'

export const SECTION_GROUPS = {
  main: ['dashboard', 'inbox', 'contacts', 'pipelines', 'tasks'],
  business: ['bookings', 'catalog', 'orders'],
  tools: ['ai_agents', 'automations', 'posts', 'broadcasts', 'channels', 'reports'],
  settings: ['templates', 'tags', 'custom_fields', 'teams', 'business_setup', 'mcp'],
} as const

export type SectionGroup = keyof typeof SECTION_GROUPS
export type SectionKey = (typeof SECTION_GROUPS)[SectionGroup][number]

export const SECTIONS: SectionKey[] = Object.values(SECTION_GROUPS).flat() as SectionKey[]

/** Settings an agent can be given: never part of "everything" (null), always ticked one by one. */
export const MANAGE_SECTIONS: SectionKey[] = [...SECTION_GROUPS.settings]
export const VIEW_SECTIONS: SectionKey[] = SECTIONS.filter((s) => !MANAGE_SECTIONS.includes(s))
const isManage = (s: SectionKey) => MANAGE_SECTIONS.includes(s)

/** Business sections that only exist when the workspace module is on. */
export const SECTION_MODULE: Partial<Record<SectionKey, 'bookings' | 'products' | 'services' | 'orders'>> = {
  bookings: 'bookings',
  orders: 'orders',
}

/** Sections that exist for this workspace (catalog needs products or services). */
export function availableSections(modules: Partial<Record<string, boolean>>): SectionKey[] {
  return SECTIONS.filter((s) => {
    if (s === 'catalog') return !!(modules.products || modules.services)
    const m = SECTION_MODULE[s]
    return !m || !!modules[m]
  })
}

/** Stored value → clean list, or null (= every section to see, no settings). */
export function normalizeSections(value: unknown): SectionKey[] | null {
  if (value === null || value === undefined) return null
  if (!Array.isArray(value)) return null
  const set = new Set(value.filter((v): v is SectionKey => SECTIONS.includes(v as SectionKey)))
  // Every section ticked and no settings is "everything" (new sections included).
  if (VIEW_SECTIONS.every((s) => set.has(s)) && !MANAGE_SECTIONS.some((s) => set.has(s))) return null
  return SECTIONS.filter((s) => set.has(s))
}

/** Error for a bad `sections` value (undefined = not sent, null = everything). */
export function sectionsInvalid(sections: unknown): string | null {
  if (sections === undefined || sections === null) return null
  if (!Array.isArray(sections) || sections.some((s) => !SECTIONS.includes(s))) return 'Las secciones no son válidas.'
  if (sections.length === 0) return 'Elige al menos una sección.'
  return null
}

/** Effective sections for a role: null = everything. */
export function effectiveSections(role: WorkspaceRole | null | undefined, stored: unknown): SectionKey[] | null {
  if (role === 'owner' || role === 'admin') return null
  return normalizeSections(stored)
}

/** Whether a stored member row (role + sections) may open a section. */
export function memberSees(m: { role: string | null; sections?: unknown }, key: SectionKey): boolean {
  return canSee(effectiveSections(m.role as WorkspaceRole, m.sections), key)
}

/** A section to see: null = all of them. A setting: only when ticked (use canManage for roles). */
export function canSee(sections: SectionKey[] | null | undefined, key: SectionKey): boolean {
  if (isManage(key)) return !!sections?.includes(key)
  return !sections || sections.includes(key)
}

/** Whether this person may change a setting: admins always, agents when it was given to them. */
export function canManage(role: WorkspaceRole | null | undefined, sections: SectionKey[] | null | undefined, key: SectionKey): boolean {
  return role === 'owner' || role === 'admin' || !!sections?.includes(key)
}

/**
 * Who may create, rename or delete tags (also inline from a chat or through
 * the MCP connector): owners and admins always, agents given «Etiquetas».
 * Applying an existing tag is open to every member.
 */
export function canManageTags(role: WorkspaceRole | null | undefined, sections: SectionKey[] | null | undefined): boolean {
  return canManage(role, sections, 'tags')
}

/** Error shown (toast) when someone without that permission tries it. */
export const TAGS_FORBIDDEN = 'Solo los administradores y quienes tienen el permiso «Etiquetas» pueden crear o cambiar etiquetas.'

// Panel pages (longest prefix first where they overlap).
const PAGE_SECTIONS: [string, SectionKey][] = [
  ['/business/bookings', 'bookings'],
  ['/business/staff', 'bookings'],
  ['/business/services', 'catalog'],
  ['/business/faqs', 'ai_agents'],
  ['/business/logs', 'ai_agents'],
  ['/healthcare', 'bookings'],
  ['/dashboard', 'dashboard'],
  ['/inbox', 'inbox'],
  ['/contacts', 'contacts'],
  ['/captures', 'contacts'],
  ['/pipelines', 'pipelines'],
  ['/tasks', 'tasks'],
  ['/catalog', 'catalog'],
  ['/orders', 'orders'],
  ['/store', 'orders'],
  ['/waitlist', 'orders'],
  ['/agents', 'ai_agents'],
  ['/automations', 'automations'],
  ['/flows', 'automations'],
  ['/posts', 'posts'],
  ['/broadcasts', 'broadcasts'],
  ['/channels', 'channels'],
  ['/reports', 'reports'],
  ['/business/setup', 'business_setup'],
]

// Pages a second section may also open (the store's Catalog tab: PDF catalog).
const PAGE_ALSO: [string, SectionKey][] = [['/store', 'catalog']]

const under = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + '/')

/** The section a panel page belongs to, or null (always open). */
export function sectionOfPage(path: string): SectionKey | null {
  return PAGE_SECTIONS.find(([p]) => under(path, p))?.[1] ?? null
}

export function pageAllowed(sections: SectionKey[] | null | undefined, path: string, role?: WorkspaceRole | null): boolean {
  const s = sectionOfPage(path)
  if (!s) return true
  if (PAGE_ALSO.some(([p, also]) => under(path, p) && canSee(sections, also))) return true
  return isManage(s) ? canManage(role, sections, s) : canSee(sections, s)
}

/** Where to land when the asked page is closed: the first open section. */
export function homeFor(sections: SectionKey[] | null | undefined): string {
  if (!sections) return '/dashboard'
  const first = sections.find((s) => !isManage(s))
  const page = first ? PAGE_SECTIONS.find(([, s]) => s === first)?.[0] : null
  return page ?? '/settings'
}

// API routes owned by panel sections. An agent may call one when ANY of the
// listed sections is open for them (the inbox reads contacts, deals and
// tasks in its side panel; pickers read the catalog...). Routes not listed
// are shared (tags, teams, media, settings...) and only check the role.
const CONTACT_USERS: SectionKey[] = ['contacts', 'inbox', 'pipelines', 'tasks', 'orders', 'bookings', 'broadcasts']
const DEAL_USERS: SectionKey[] = ['pipelines', 'inbox', 'contacts', 'tasks']
const API_SECTIONS: [string, SectionKey[]][] = [
  ['/api/conversations', ['inbox']],
  ['/api/inbox/conversations', ['inbox']],
  ['/api/inbox/messages', ['inbox']],
  ['/api/inbox/contacts', CONTACT_USERS],
  ['/api/calls', ['inbox']],
  ['/api/ai-assist', ['inbox']],
  ['/api/contacts', CONTACT_USERS],
  ['/api/crm/contacts', CONTACT_USERS],
  ['/api/captures', ['contacts']],
  ['/api/deals', DEAL_USERS],
  ['/api/pipelines', DEAL_USERS],
  ['/api/crm/deals', DEAL_USERS],
  ['/api/crm/pipelines', DEAL_USERS],
  ['/api/crm/stages', DEAL_USERS],
  ['/api/crm/lost-reasons', DEAL_USERS],
  ['/api/real-estate', ['pipelines', 'catalog', 'contacts', 'inbox']],
  ['/api/tasks', ['tasks', 'inbox', 'contacts', 'pipelines']],
  ['/api/orders', ['orders']],
  ['/api/store', ['orders']],
  ['/api/meta-catalog', ['orders', 'catalog']],
  ['/api/waitlist', ['orders', 'catalog']],
  ['/api/catalog', ['catalog', 'orders', 'posts', 'inbox']],
  ['/api/bookings', ['bookings', 'inbox', 'automations']],
  ['/api/business/bookings', ['bookings', 'inbox', 'automations']],
  ['/api/business/staff', ['bookings', 'inbox']],
  ['/api/healthcare', ['bookings']],
  ['/api/business/faqs', ['ai_agents', 'automations']],
  ['/api/business/ai-agents', ['ai_agents', 'automations', 'channels']],
  ['/api/business/ai-logs', ['ai_agents']],
  ['/api/agents', ['ai_agents', 'automations', 'channels']],
  ['/api/automations', ['automations']],
  ['/api/flows', ['automations']],
  ['/api/comment-rules', ['automations']],
  ['/api/social', ['posts']],
  ['/api/broadcasts', ['broadcasts']],
  ['/api/messenger-marketing', ['broadcasts', 'inbox']],
  ['/api/reports', ['reports', 'dashboard']],
  ['/api/dashboard', ['dashboard']],
  ['/api/business/dashboard', ['dashboard']],
]

// Admin-only API routes an agent may use once given that setting.
const MANAGE_API: [string, SectionKey][] = [
  ['/api/whatsapp/templates', 'templates'],
  ['/api/tags', 'tags'],
  ['/api/crm/custom-fields', 'custom_fields'],
  ['/api/teams', 'teams'],
  // Grupos de atención also holds the close reasons, CSAT survey and auto-close cards.
  ['/api/inbox/close-reasons', 'teams'],
  ['/api/inbox/csat', 'teams'],
  ['/api/inbox/auto-close', 'teams'],
  ['/api/business/workspace', 'business_setup'],
  ['/api/business/hours', 'business_setup'],
  ['/api/business/payment-methods', 'business_setup'],
  ['/api/real-estate/routing-rules', 'business_setup'],
]

/** Whether an agent's settings let them use this admin-only API path. */
export function manageApiAllowed(sections: SectionKey[] | null | undefined, path: string): boolean {
  if (!sections) return false
  const hit = MANAGE_API.find(([p]) => under(path, p))
  return !!hit && sections.includes(hit[1])
}

// Routes every agent needs a setting for (admins always pass).
const SETTING_API: [string, SectionKey][] = [['/api/integrations/mcp', 'mcp']]

/** Whether this person may call a route that needs a setting (true when none is needed). */
export function settingApiAllowed(role: WorkspaceRole | null | undefined, sections: SectionKey[] | null | undefined, path: string): boolean {
  const hit = SETTING_API.find(([p]) => under(path, p))
  return !hit || canManage(role, sections, hit[1])
}

/** Whether a member row may use the MCP connector (admins and owners always; agents when given it). */
export function mayUseMcp(m: { role: string | null; sections?: unknown } | null | undefined): boolean {
  if (!m) return false
  const role = m.role as WorkspaceRole
  return canManage(role, effectiveSections(role, m.sections), 'mcp')
}

/** Whether a member with these sections may call this API path. */
export function apiAllowed(sections: SectionKey[] | null | undefined, path: string): boolean {
  if (!sections) return true
  const hit = API_SECTIONS.filter(([p]) => under(path, p)).sort((a, b) => b[0].length - a[0].length)[0]
  return !hit || hit[1].some((s) => sections.includes(s))
}

// MCP tools (the connector acts as the person, so it sees what they see).
const TOOL_SECTIONS: Record<string, SectionKey> = {
  list_conversations: 'inbox',
  get_conversation: 'inbox',
  list_messages: 'inbox',
  reply_to_conversation: 'inbox',
  update_conversation: 'inbox',
  list_contacts: 'contacts',
  get_contact: 'contacts',
  create_contact: 'contacts',
  update_contact: 'contacts',
  tag_contact: 'contacts',
  untag_contact: 'contacts',
  merge_contacts: 'contacts',
  create_tag: 'tags',
  update_tag: 'tags',
  create_team: 'teams',
  create_product: 'catalog',
  create_pipeline: 'pipelines',
  list_bookings: 'bookings',
  list_orders: 'orders',
  list_products: 'catalog',
  list_pipelines: 'pipelines',
  list_deals: 'pipelines',
  create_deal: 'pipelines',
  update_deal: 'pipelines',
  list_tasks: 'tasks',
  create_task: 'tasks',
  get_report: 'reports',
  list_agents: 'ai_agents',
  create_agent: 'ai_agents',
  update_agent: 'ai_agents',
  list_faqs: 'ai_agents',
  create_faq: 'ai_agents',
  update_faq: 'ai_agents',
  list_automations: 'automations',
  get_automation: 'automations',
  create_automation: 'automations',
  set_automation_active: 'automations',
  list_flows: 'automations',
  get_flow: 'automations',
  create_flow: 'automations',
  set_flow_status: 'automations',
  list_comment_rules: 'automations',
  create_comment_rule: 'automations',
}

export function toolSectionAllowed(sections: SectionKey[] | null | undefined, tool: string, role?: WorkspaceRole | null): boolean {
  const s = TOOL_SECTIONS[tool]
  if (!s) return true
  // Settings sections (tags, teams...): admins always, agents when given.
  return isManage(s) ? canManage(role, sections, s) : canSee(sections, s)
}
