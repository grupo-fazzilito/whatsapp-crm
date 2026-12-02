// Client-safe: which panel sections a member may open. Owners and admins see
// everything; an agent sees the sections ticked for them (null = all).
// Settings (their profile), Support and the welcome page are always open.
import type { WorkspaceRole } from './constants'

export const SECTION_GROUPS = {
  main: ['dashboard', 'inbox', 'contacts', 'pipelines', 'tasks'],
  business: ['bookings', 'catalog', 'orders'],
  tools: ['ai_agents', 'automations', 'posts', 'broadcasts', 'channels', 'reports'],
} as const

export type SectionGroup = keyof typeof SECTION_GROUPS
export type SectionKey = (typeof SECTION_GROUPS)[SectionGroup][number]

export const SECTIONS: SectionKey[] = Object.values(SECTION_GROUPS).flat() as SectionKey[]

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

/** Stored value → clean list, or null (= everything). */
export function normalizeSections(value: unknown): SectionKey[] | null {
  if (value === null || value === undefined) return null
  if (!Array.isArray(value)) return null
  const set = new Set(value.filter((v): v is SectionKey => SECTIONS.includes(v as SectionKey)))
  // Every section ticked is the same as "everything" (new sections included).
  if (SECTIONS.every((s) => set.has(s))) return null
  return SECTIONS.filter((s) => set.has(s))
}

/** Error for a bad `sections` value (undefined = not sent, null = everything). */
export function sectionsInvalid(sections: unknown): string | null {
  if (sections === undefined || sections === null) return null
  if (!Array.isArray(sections) || sections.some((s) => !SECTIONS.includes(s))) return 'Invalid sections'
  if (sections.length === 0) return 'Choose at least one section'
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

export function canSee(sections: SectionKey[] | null | undefined, key: SectionKey): boolean {
  return !sections || sections.includes(key)
}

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
]

const under = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + '/')

/** The section a panel page belongs to, or null (always open). */
export function sectionOfPage(path: string): SectionKey | null {
  return PAGE_SECTIONS.find(([p]) => under(path, p))?.[1] ?? null
}

export function pageAllowed(sections: SectionKey[] | null | undefined, path: string): boolean {
  const s = sectionOfPage(path)
  return !s || canSee(sections, s)
}

/** Where to land when the asked page is closed: the first open section. */
export function homeFor(sections: SectionKey[] | null | undefined): string {
  if (!sections) return '/dashboard'
  const first = sections[0]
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

export function toolSectionAllowed(sections: SectionKey[] | null | undefined, tool: string): boolean {
  const s = TOOL_SECTIONS[tool]
  return !s || canSee(sections, s)
}
