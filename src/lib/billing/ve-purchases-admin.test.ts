import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/db/prisma', () => ({ prisma: {} }))
const { caracasMonth, purchasesCsv } = await import('./ve-purchases-admin')

describe('Venezuela purchases for the allied company', () => {
  it('months run on Caracas time', () => {
    expect(caracasMonth('2026-12')).toEqual({ from: new Date('2026-12-01T04:00:00Z'), to: new Date('2027-01-01T04:00:00Z') })
    expect(caracasMonth('2026-13')).toBeNull()
  })

  it('the CSV lists paid purchases only, with Bs at the BCV rate, and defuses formulas', () => {
    const base = { workspace_id: 'w', owner_email: 'a@b.ve', legal_name: null, doc_number: 'J-123', credits: 1000, amount_usd: 6, session_id: 's', created_at: '2026-12-10T00:00:00Z' }
    const csv = purchasesCsv([
      { ...base, id: 'p1', business: '=HYPERLINK("x")', bcv_rate: 50, amount_ves: 300, status: 'paid', paid_at: '2026-12-10T12:00:00Z' },
      { ...base, id: 'p2', business: 'Pending', bcv_rate: null, amount_ves: null, status: 'pending', paid_at: null },
    ])
    const lines = csv.trim().split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[1]).toContain('2026-12-10')
    expect(lines[1]).toContain('6.00,50,300.00')
    expect(lines[1]).toContain(`"'=HYPERLINK(""x"")"`)
  })
})
