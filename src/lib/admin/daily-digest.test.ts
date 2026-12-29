import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const { limaClock, renderDigest, LIST_MAX, DIGEST_SECTIONS } = await import('./daily-digest')
const { createTranslator } = await import('@/i18n/translate')
type Section = Parameters<typeof renderDigest>[0][number]

const t = createTranslator('es')
const empty = (): Section[] => DIGEST_SECTIONS.map((key) => ({ key, count: 0, items: [] }))

describe('admin daily report', () => {
  it('reads the Lima clock (UTC-5)', () => {
    expect(limaClock(new Date('2026-12-29T22:59:00Z'))).toEqual({ date: '2026-12-29', hour: 17 })
    expect(limaClock(new Date('2026-12-29T23:00:00Z'))).toEqual({ date: '2026-12-29', hour: 18 })
    // After midnight UTC it is still the evening before in Lima.
    expect(limaClock(new Date('2026-12-30T03:00:00Z'))).toEqual({ date: '2026-12-29', hour: 22 })
  })

  it('names up to LIST_MAX per section and sums up the rest', () => {
    const sections = empty()
    const emails = Array.from({ length: LIST_MAX }, (_, i) => `persona${i}@x.com`)
    sections[0] = { key: 'users', count: 130, items: emails }
    sections[6] = { key: 'payments', count: 2, items: ['Panadería · S/ 39.99', 'Barbería · S/ 39.99'], note: 'Total cobrado: S/ 79.98' }
    const mail = renderDigest(sections, { t, date: '2026-12-29', base: 'https://whasalia.com' })
    expect(mail.subject).toContain('130 nuevos usuarios')
    expect(mail.subject).toContain('2 pagos cobrados')
    expect(mail.text).toContain('persona0@x.com')
    expect(mail.text).toContain('… y 120 más')
    expect(mail.text).toContain('Total cobrado: S/ 79.98')
    // The summary table lists every section, the quiet ones too.
    expect(mail.html).toContain('Libro de Reclamaciones')
    expect(mail.html).toContain('https://whasalia.com/admin-panel/clients')
    expect(mail.text).not.toContain('Tickets de soporte') // empty sections aren't detailed in the text
  })

  it('a quiet day still sends a short email', () => {
    const mail = renderDigest(empty(), { t, date: '2026-12-29', base: 'https://whasalia.com' })
    expect(mail.subject).toContain('sin novedades')
    expect(mail.text).toContain('Día sin novedades')
  })

  it('escapes names in the html', () => {
    const sections = empty()
    sections[1] = { key: 'workspaces', count: 1, items: ['<b>Tienda</b> · a@x.com'] }
    expect(renderDigest(sections, { t, date: '2026-12-29', base: 'https://w.com' }).html).toContain('&lt;b&gt;Tienda&lt;/b&gt;')
  })
})
