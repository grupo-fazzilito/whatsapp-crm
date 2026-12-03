import { describe, expect, it } from 'vitest'
import {
  backoffMs, contactRecord, dealHash, dealRecord, DEFAULT_FIELD_MAP, localStageFor, noteContent, normalizeSettings, originLabel,
  parseNotification, profileFromZoho, profileHash, pushedProfileHash, receivesFromZoho, sendsToZoho, zohoStageFor, type LocalContact,
} from './model'
import { dataCenterOf, trustedAccountsServer, trustedApiDomain } from './endpoints'

const contact = (over: Partial<LocalContact> = {}): LocalContact => ({
  id: 'c1', name: 'Ana Pérez', phone: '+51999000111', email: 'ana@mail.pe', company: 'Bodega Ana', custom: {}, origin: null, tags: [], ...over,
})

describe('settings', () => {
  it('defaults: Whasalia → Zoho, note with the last message, working field map', () => {
    const s = normalizeSettings({})
    expect(s.direction).toBe('to_zoho')
    expect(s.conversations).toBe('last_message')
    expect(s.field_map).toEqual(DEFAULT_FIELD_MAP)
  })
  it('drops invalid values and duplicated targets', () => {
    const s = normalizeSettings({
      direction: 'sideways',
      conversations: 'ai_summary',
      field_map: [{ source: 'name', target: 'Last_Name' }, { source: 'email', target: 'Last_Name' }, { source: 'x', target: 'Phone' }, { source: 'cf:00000000-0000-0000-0000-000000000001', target: 'Custom_1' }, { source: 'phone', target: 'bad name' }],
      stage_map: { '00000000-0000-0000-0000-000000000002': 'Negotiation', nope: 'X' },
    })
    expect(s.direction).toBe('to_zoho')
    expect(s.conversations).toBe('ai_summary')
    expect(s.field_map).toEqual([{ source: 'name', target: 'Last_Name' }, { source: 'cf:00000000-0000-0000-0000-000000000001', target: 'Custom_1' }])
    expect(s.stage_map).toEqual({ '00000000-0000-0000-0000-000000000002': 'Negotiation' })
  })
  it('direction helpers', () => {
    expect([sendsToZoho('to_zoho'), sendsToZoho('from_zoho'), sendsToZoho('both')]).toEqual([true, false, true])
    expect([receivesFromZoho('to_zoho'), receivesFromZoho('from_zoho'), receivesFromZoho('both')]).toEqual([false, true, true])
  })
})

describe('contact mapping', () => {
  it('fills the Lead with the defaults', () => {
    expect(contactRecord(contact(), DEFAULT_FIELD_MAP, 'Leads')).toEqual({
      Last_Name: 'Ana Pérez', Mobile: '+51999000111', Phone: '+51999000111', Email: 'ana@mail.pe', Company: 'Bodega Ana', Lead_Source: 'Orgánico',
    })
  })
  it('Last_Name falls back to the phone, then email (mandatory in Zoho)', () => {
    expect(contactRecord(contact({ name: null }), DEFAULT_FIELD_MAP, 'Leads').Last_Name).toBe('+51999000111')
    expect(contactRecord(contact({ name: ' ', phone: null }), DEFAULT_FIELD_MAP, 'Leads').Last_Name).toBe('ana@mail.pe')
    expect(contactRecord(contact({ name: null }), [{ source: 'email', target: 'Email' }], 'Leads').Last_Name).toBe('+51999000111')
  })
  it('Contacts never get Company (it is the Account lookup) and unknown fields are dropped', () => {
    const r = contactRecord(contact(), [...DEFAULT_FIELD_MAP, { source: 'origin_detail', target: 'Gone_Field' }], 'Contacts', new Set(['Last_Name', 'Email', 'Mobile', 'Phone', 'Lead_Source']))
    expect(r.Company).toBeUndefined()
    expect(r.Gone_Field).toBeUndefined()
    expect(r.Email).toBe('ana@mail.pe')
  })
  it('lead source from the first touch: ad headline, campaign link name, organic', () => {
    expect(originLabel({ source_type: 'ad', headline: 'Promo navidad', link_name: null })).toBe('Anuncio: Promo navidad')
    expect(originLabel({ source_type: 'post', headline: null, link_name: null })).toBe('Publicación')
    expect(originLabel({ source_type: 'link', headline: 'x', link_name: 'Influencer Ana' })).toBe('Enlace de campaña: Influencer Ana')
    expect(originLabel(null, 'en')).toBe('Organic')
  })
  it('custom fields map by id', () => {
    const r = contactRecord(contact({ custom: { 'f1': 'Lima' } }), [{ source: 'cf:f1', target: 'City' }], 'Leads')
    expect(r.City).toBe('Lima')
  })
})

describe('loop prevention', () => {
  it('what we push hashes the same as what Zoho sends back', () => {
    const c = contact()
    const sent = contactRecord(c, DEFAULT_FIELD_MAP, 'Leads')
    expect(profileHash(profileFromZoho({ id: '1', ...sent }, DEFAULT_FIELD_MAP))).toBe(pushedProfileHash(c, DEFAULT_FIELD_MAP, 'Leads'))
  })
  it('a contact without a name round-trips too (Last_Name = phone)', () => {
    const c = contact({ name: null })
    const sent = contactRecord(c, DEFAULT_FIELD_MAP, 'Leads')
    expect(profileHash(profileFromZoho(sent, DEFAULT_FIELD_MAP))).toBe(pushedProfileHash(c, DEFAULT_FIELD_MAP, 'Leads'))
  })
  it('a real change in Zoho changes the hash; formatting does not', () => {
    const base = profileHash({ name: 'Ana', phone: '+51 999 000 111', email: 'ANA@mail.pe', company: null })
    expect(profileHash({ name: 'ana', phone: '51999000111', email: 'ana@mail.pe', company: '' })).toBe(base)
    expect(profileHash({ name: 'Ana María', phone: '51999000111', email: 'ana@mail.pe', company: null })).not.toBe(base)
  })
  it('First_Name + Last_Name come back as one name; Account_Name as the company of a Contact', () => {
    const p = profileFromZoho({ First_Name: 'Ana', Last_Name: 'Pérez', Account_Name: { name: 'Bodega', id: '9' } }, DEFAULT_FIELD_MAP)
    expect(p.name).toBe('Ana Pérez')
    expect(p.company).toBe('Bodega')
  })
})

describe('deals', () => {
  const stages = ['Qualification', 'Negotiation/Review', 'Closed Won', 'Closed Lost']
  it('mapping first, then same name, then won/lost, then the first stage', () => {
    expect(zohoStageFor({ stage_id: 's1', stage_name: 'Nuevo', status: 'open' }, { s1: 'Negotiation/Review' }, stages)).toBe('Negotiation/Review')
    expect(zohoStageFor({ stage_id: 's2', stage_name: 'closed won', status: 'open' }, {}, stages)).toBe('Closed Won')
    expect(zohoStageFor({ stage_id: 's3', stage_name: 'Ganado', status: 'won' }, {}, stages)).toBe('Closed Won')
    expect(zohoStageFor({ stage_id: 's4', stage_name: 'Perdido', status: 'lost' }, {}, stages)).toBe('Closed Lost')
    expect(zohoStageFor({ stage_id: 's5', stage_name: 'Nuevo', status: 'open' }, {}, stages)).toBe('Qualification')
  })
  it('Zoho stage back to our stage', () => {
    const ours = [{ id: 'a', name: 'Nuevo' }, { id: 'b', name: 'Negociación' }]
    expect(localStageFor('Negotiation/Review', ours, { b: 'Negotiation/Review' })).toBe('b')
    expect(localStageFor('nuevo', ours, {})).toBe('a')
    expect(localStageFor('Closed Won', ours, {})).toBeNull()
  })
  it('deal record links the Contact (a Lead cannot hold a deal) and always has a closing date', () => {
    const d = { id: 'd', title: 'Pedido grande', value: 1200, status: 'open', stage_id: 's', stage_name: 'x', expected_close_date: null }
    const r = dealRecord(d, 'Qualification', { module: 'Contacts', id: '77' }, new Date('2026-12-01T00:00:00Z'))
    expect(r).toMatchObject({ Deal_Name: 'Pedido grande', Stage: 'Qualification', Amount: 1200, Closing_Date: '2026-12-31', Contact_Name: { id: '77' } })
    expect(dealRecord(d, 'Qualification', { module: 'Leads', id: '1' }).Contact_Name).toBeUndefined()
    expect(dealHash({ title: 'A', amount: 1, stage: 'X' })).toBe(dealHash({ title: 'a ', amount: 1, stage: 'x' }))
  })
})

describe('notes', () => {
  const base = { locale: 'es', closedAt: '3 dic 2026', channel: 'WhatsApp', lastMessage: 'Gracias, paso mañana', url: 'https://whasalia.com/inbox?c=1' }
  it('option B: last message and link', () => {
    const n = noteContent(base)
    expect(n.content).toContain('«Gracias, paso mañana»')
    expect(n.content).toContain('https://whasalia.com/inbox?c=1')
  })
  it('option C: the summary instead of the last message', () => {
    const n = noteContent({ ...base, summary: { key_points: ['Quiere 3 cajas'], customer_intent: 'Comprar', pending: [], next_step: 'Enviar cotización' } })
    expect(n.content).toContain('• Quiere 3 cajas')
    expect(n.content).not.toContain('Gracias, paso mañana')
  })
  it('option C without credits says so and sends option B', () => {
    const n = noteContent({ ...base, noCredits: true })
    expect(n.content).toContain('no tiene créditos')
    expect(n.content).toContain('Gracias, paso mañana')
  })
})

describe('multi data center and notifications', () => {
  it('only Zoho accounts servers and API domains are trusted', () => {
    expect(trustedAccountsServer('https://accounts.zoho.eu')).toBe('https://accounts.zoho.eu')
    expect(trustedAccountsServer('https://accounts.zohocloud.ca/')).toBe('https://accounts.zohocloud.ca')
    expect(trustedAccountsServer('https://accounts.zoho.com.evil.io')).toBeNull()
    expect(trustedAccountsServer('http://accounts.zoho.com')).toBeNull()
    expect(trustedApiDomain('https://www.zohoapis.in')).toBe('https://www.zohoapis.in')
    expect(trustedApiDomain('https://zohoapis.attacker.com')).toBeNull()
    expect(dataCenterOf('https://accounts.zoho.com.au')).toBe('AU')
    expect(dataCenterOf('https://accounts.zohocloud.ca')).toBe('CA')
  })
  it('parses a Watch callback', () => {
    expect(parseNotification({ channel_id: 1733, token: 'tk', module: 'Leads', operation: 'update', ids: ['1', 2, 'x'], server_time: 1 })).toEqual({
      channel_id: '1733', token: 'tk', module: 'Leads', operation: 'update', ids: ['1', '2'],
    })
    expect(parseNotification({ module: 'Leads' })).toBeNull()
  })
  it('backoff grows and is capped', () => {
    expect(backoffMs(1)).toBe(60_000)
    expect(backoffMs(3)).toBe(240_000)
    expect(backoffMs(20)).toBe(6 * 3600_000)
  })
})
