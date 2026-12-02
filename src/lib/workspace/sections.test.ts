import { describe, expect, it } from 'vitest'
import {
  SECTIONS,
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
    expect(normalizeSections([...SECTIONS])).toBeNull()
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
    expect(sectionsInvalid([])).toMatch(/at least one/)
    expect(sectionsInvalid(['inbox', 'admin'])).toBe('Invalid sections')
    expect(sectionsInvalid('inbox')).toBe('Invalid sections')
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
