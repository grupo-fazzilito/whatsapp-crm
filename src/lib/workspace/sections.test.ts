import { describe, expect, it } from 'vitest'
import {
  SECTIONS,
  VIEW_SECTIONS,
  canManage,
  canSee,
  manageApiAllowed,
  mayUseMcp,
  settingApiAllowed,
  apiAllowed,
  availableSections,
  effectiveSections,
  homeFor,
  memberSees,
  normalizeSections,
  pageAllowed,
  sectionOfPage,
  sectionsInvalid,
  toolSectionAllowed,
} from './sections'

describe('member sections', () => {
  it('null, everything or junk-free lists', () => {
    expect(normalizeSections(null)).toBeNull()
    expect(normalizeSections(undefined)).toBeNull()
    expect(normalizeSections('inbox')).toBeNull()
    expect(normalizeSections([...VIEW_SECTIONS])).toBeNull()
    // Settings are never implied: everything + a setting stays a list.
    expect(normalizeSections([...VIEW_SECTIONS, 'templates'])).toEqual([...VIEW_SECTIONS, 'templates'])
    expect(normalizeSections([...SECTIONS])).toEqual(SECTIONS)
    expect(normalizeSections(['orders', 'nope', 'inbox', 'inbox'])).toEqual(['inbox', 'orders'])
  })

  it('owners and admins always see everything', () => {
    expect(effectiveSections('owner', ['inbox'])).toBeNull()
    expect(effectiveSections('admin', ['inbox'])).toBeNull()
    expect(effectiveSections('agent', ['inbox'])).toEqual(['inbox'])
    expect(memberSees({ role: 'agent', sections: ['orders'] }, 'inbox')).toBe(false)
    expect(memberSees({ role: 'agent', sections: null }, 'inbox')).toBe(true)
    expect(memberSees({ role: 'admin', sections: ['orders'] }, 'inbox')).toBe(true)
  })

  it('validates what the panel sends', () => {
    expect(sectionsInvalid(undefined)).toBeNull()
    expect(sectionsInvalid(null)).toBeNull()
    expect(sectionsInvalid(['inbox'])).toBeNull()
    expect(sectionsInvalid([])).toMatch(/al menos una/)
    expect(sectionsInvalid(['inbox', 'admin'])).toBe('Las secciones no son válidas.')
    expect(sectionsInvalid('inbox')).toBe('Las secciones no son válidas.')
  })

  it('pages map to their section; settings and support stay open', () => {
    expect(sectionOfPage('/inbox')).toBe('inbox')
    expect(sectionOfPage('/business/bookings/new')).toBe('bookings')
    expect(sectionOfPage('/business/faqs')).toBe('ai_agents')
    expect(sectionOfPage('/store')).toBe('orders')
    expect(sectionOfPage('/flows/abc')).toBe('automations')
    expect(sectionOfPage('/inboxes')).toBeNull()
    const onlyInbox = ['inbox'] as const
    expect(pageAllowed([...onlyInbox], '/inbox')).toBe(true)
    expect(pageAllowed([...onlyInbox], '/orders')).toBe(false)
    expect(pageAllowed([...onlyInbox], '/settings')).toBe(true)
    expect(pageAllowed([...onlyInbox], '/support')).toBe(true)
    expect(pageAllowed(null, '/orders')).toBe(true)
    // The store's Catalog tab (PDF catalog) is open to the catalog section too.
    expect(pageAllowed(['catalog'], '/store')).toBe(true)
    expect(pageAllowed(['inbox'], '/store')).toBe(false)
  })

  it('lands on the first open section', () => {
    expect(homeFor(null)).toBe('/dashboard')
    expect(homeFor(['orders'])).toBe('/orders')
    expect(homeFor(['inbox', 'orders'])).toBe('/inbox')
    expect(homeFor(['bookings'])).toBe('/business/bookings')
  })

  it('API routes: owned, shared by several sections, or open', () => {
    expect(apiAllowed(['orders'], '/api/conversations/123')).toBe(false)
    expect(apiAllowed(['orders'], '/api/orders/123/status')).toBe(true)
    expect(apiAllowed(['orders'], '/api/contacts')).toBe(true) // order contact picker
    expect(apiAllowed(['orders'], '/api/automations')).toBe(false)
    expect(apiAllowed(['inbox'], '/api/crm/deals')).toBe(true) // inbox side panel
    expect(apiAllowed(['inbox'], '/api/orders')).toBe(false)
    expect(apiAllowed(['inbox'], '/api/tags')).toBe(true)
    expect(apiAllowed(['inbox'], '/api/inbox/unread')).toBe(true)
    expect(apiAllowed(['orders'], '/api/inbox/messages')).toBe(false)
    expect(apiAllowed(['dashboard'], '/api/business/dashboard')).toBe(true)
    expect(apiAllowed(['inbox'], '/api/business/dashboard')).toBe(false)
    expect(apiAllowed(['inbox'], '/api/business/hours')).toBe(true)
    expect(apiAllowed(null, '/api/orders')).toBe(true)
  })

  it('settings: only when given; admins always', () => {
    expect(canSee(null, 'templates')).toBe(false)
    expect(canSee(['inbox', 'templates'], 'templates')).toBe(true)
    expect(canManage('agent', null, 'business_setup')).toBe(false)
    expect(canManage('agent', ['business_setup'], 'business_setup')).toBe(true)
    expect(canManage('admin', null, 'business_setup')).toBe(true)
    expect(pageAllowed(null, '/business/setup', 'agent')).toBe(false)
    expect(pageAllowed(null, '/business/setup', 'admin')).toBe(true)
    expect(pageAllowed(['inbox', 'business_setup'], '/business/setup', 'agent')).toBe(true)
    expect(manageApiAllowed(['templates'], '/api/whatsapp/templates/abc/submit')).toBe(true)
    expect(manageApiAllowed(['templates'], '/api/business/workspace')).toBe(false)
    expect(manageApiAllowed(null, '/api/whatsapp/templates')).toBe(false)
    expect(manageApiAllowed(['business_setup'], '/api/workspaces/members')).toBe(false)
    expect(homeFor(['templates', 'orders'])).toBe('/orders')
    expect(homeFor(['templates'])).toBe('/settings')
  })

  it('MCP connector: admins always, agents only when given it', () => {
    expect(mayUseMcp({ role: 'owner', sections: null })).toBe(true)
    expect(mayUseMcp({ role: 'admin', sections: ['inbox'] })).toBe(true)
    expect(mayUseMcp({ role: 'agent', sections: null })).toBe(false)
    expect(mayUseMcp({ role: 'agent', sections: ['inbox', 'mcp'] })).toBe(true)
    expect(mayUseMcp(null)).toBe(false)
    expect(settingApiAllowed('agent', null, '/api/integrations/mcp/connections')).toBe(false)
    expect(settingApiAllowed('agent', ['mcp'], '/api/integrations/mcp/connections')).toBe(true)
    expect(settingApiAllowed('admin', null, '/api/integrations/mcp/activity')).toBe(true)
    expect(settingApiAllowed('agent', null, '/api/tags')).toBe(true)
  })

  it('MCP tools follow the same sections', () => {
    expect(toolSectionAllowed(['inbox'], 'reply_to_conversation')).toBe(true)
    expect(toolSectionAllowed(['inbox'], 'list_orders')).toBe(false)
    expect(toolSectionAllowed(['inbox'], 'get_business')).toBe(true)
    expect(toolSectionAllowed(null, 'list_orders')).toBe(true)
  })

  it('only offers the sections the business has', () => {
    const none = availableSections({})
    expect(none).not.toContain('bookings')
    expect(none).not.toContain('orders')
    expect(none).not.toContain('catalog')
    expect(none).toContain('inbox')
    expect(availableSections({ services: true })).toContain('catalog')
    expect(availableSections({ orders: true, bookings: true })).toEqual(expect.arrayContaining(['orders', 'bookings']))
  })
})
