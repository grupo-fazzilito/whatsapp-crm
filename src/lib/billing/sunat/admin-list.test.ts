import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/db/prisma', () => ({ prisma: {} }))
vi.mock('@/lib/platform/settings', () => ({ getPlatformSetting: vi.fn() }))

const { limaMonthRange, peruInvoicesCsv } = await import('./admin-list')

describe('Facturación Perú', () => {
  it('a month runs from midnight to midnight in Lima (UTC-5)', () => {
    expect(limaMonthRange('2026-12')).toEqual({ from: new Date('2026-12-01T05:00:00Z'), to: new Date('2027-01-01T05:00:00Z') })
    expect(limaMonthRange('2027-02')).toEqual({ from: new Date('2027-02-01T05:00:00Z'), to: new Date('2027-03-01T05:00:00Z') })
  })

  it('the CSV has one line per charge, quoted when needed', () => {
    const csv = peruInvoicesCsv([{
      invoice_id: 'i1', business: 'Barbería "Leo", SAC', workspace_id: 'w', reason: null, amount_cents: 3999,
      created_at: '2026-12-28T10:00:00.000Z', status: 'accepted', kind: 'boleta', number: 'B001-1',
      customer: { doc_number: '12345678', name: 'Leo', email: null }, attempts: 1, error: null, next_try_at: null, can_retry: false, test: false,
    }])
    const lines = csv.replace('\uFEFF', '').trim().split('\n')
    expect(lines[0]).toBe('fecha,negocio,comprobante,numero,documento_cliente,cliente,total_soles,estado,error')
    expect(lines[1]).toBe('2026-12-28T10:00:00.000Z,"Barbería ""Leo"", SAC",boleta,B001-1,12345678,Leo,39.99,accepted,')
  })
})
