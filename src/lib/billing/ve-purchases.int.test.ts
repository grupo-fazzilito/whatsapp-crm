// Venezuela's prepaid credits with Mispidi (gateway mocked), against a real PostgreSQL:
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/billing/ve-purchases.int.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

const h = vi.hoisted(() => ({
  createPaymentSession: vi.fn(),
  getPaymentStatus: vi.fn(),
}))
vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))
vi.mock('./mispidi', async (orig) => ({
  ...(await orig<typeof import('./mispidi')>()),
  configFor: (test: boolean) => ({ baseUrl: test ? 'https://sandbox.example' : 'https://live.example', shortName: 's', password: 'p', agreementId: test ? 'ag-test' : 'ag1', webhookSecret: 'whsec' }),
  createPaymentSession: h.createPaymentSession,
  getPaymentStatus: h.getPaymentStatus,
}))

const pg = await pgTest()

describe.skipIf(!pg)('Venezuela credit purchases on PostgreSQL', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const ve = await import('./ve-purchases')
  const { creditBalance } = await import('./credits')
  const { hasActiveSubscription } = await import('./subscriptions')
  let vz: Awaited<ReturnType<typeof workspace>>
  let pe: Awaited<ReturnType<typeof workspace>>
  let n = 0

  beforeAll(async () => {
    vz = await workspace({ name: 'Caracas Shop' })
    pe = await workspace({ name: 'Lima Shop' })
    await prisma.workspaces.update({ where: { id: vz.workspaceId }, data: { country: 'VE' } })
    await prisma.workspaces.update({ where: { id: pe.workspaceId }, data: { country: 'PE' } })
  })
  afterAll(async () => {
    await cleanup(vz, pe)
    await prisma.$disconnect()
  })
  beforeEach(() => {
    h.createPaymentSession.mockReset()
    h.getPaymentStatus.mockReset()
    h.createPaymentSession.mockImplementation(async () => ({ session_id: `sess_${++n}_${vz.workspaceId}`, payment_url: `https://pay.example/${n}` }))
  })

  it('only Venezuelan businesses buy, in whole thousands', async () => {
    expect(await ve.startPurchase(pe.workspaceId, 1000, pe.userId, 'https://app.test')).toEqual({ ok: false, error: 'not_venezuela' })
    expect(await ve.startPurchase(vz.workspaceId, 1500, vz.userId, 'https://app.test')).toEqual({ ok: false, error: 'invalid_credits' })
    expect(h.createPaymentSession).not.toHaveBeenCalled()
  })

  it('opens a US$ payment page, and paying grants never-expiring credits plus 30 days per 1,000', async () => {
    const before = await creditBalance(vz.workspaceId)
    expect(await hasActiveSubscription(vz.workspaceId)).toBe(false)

    const r = await ve.startPurchase(vz.workspaceId, 2000, vz.userId, 'https://app.test')
    expect(r).toMatchObject({ ok: true, payment_url: expect.stringContaining('https://pay.example/') })
    expect(h.createPaymentSession.mock.calls[0][1]).toMatchObject({
      amountCents: 1200,
      successUrl: expect.stringContaining('https://app.test/settings?tab=invoicing&purchase='),
      webhookUrl: 'https://app.test/api/billing/mispidi/webhook',
    })
    const id = (r as { id: string }).id
    const row = await prisma.credit_purchases.findUniqueOrThrow({ where: { id } })
    expect(row).toMatchObject({ status: 'pending', credits: 2000, amount_cents: 1200, currency: 'USD', plan_days: 60 })

    // Mispidi's webhook says paid; settling twice grants once.
    h.getPaymentStatus.mockResolvedValue({ status: 'paid', bcvRate: 52.5 })
    expect(await ve.handleSessionNotice(row.session_id!)).toBe('paid')
    expect(await ve.handleSessionNotice(row.session_id!)).toBe('paid')
    expect(await ve.settlePurchase(id)).toBe(false)

    expect(await creditBalance(vz.workspaceId)).toBe(before + 2000)
    const lot = await prisma.credit_lots.findFirstOrThrow({ where: { workspace_id: vz.workspaceId, source: 'purchase' } })
    expect(new Date(lot.expires_at).getUTCFullYear()).toBe(2100)

    const ws = await prisma.workspaces.findUniqueOrThrow({ where: { id: vz.workspaceId }, select: { paid_until: true } })
    const days = (new Date(ws.paid_until!).getTime() - Date.now()) / 86_400_000
    expect(days).toBeGreaterThan(59.9)
    expect(days).toBeLessThan(60.1)
    expect(await hasActiveSubscription(vz.workspaceId)).toBe(true)
    expect(Number((await prisma.credit_purchases.findUniqueOrThrow({ where: { id } })).bcv_rate)).toBe(52.5)
  })

  it('a second purchase adds its days after the ones left', async () => {
    const until = new Date((await prisma.workspaces.findUniqueOrThrow({ where: { id: vz.workspaceId } })).paid_until!)
    const r = await ve.startPurchase(vz.workspaceId, 1000, vz.userId, 'https://app.test')
    h.getPaymentStatus.mockResolvedValue({ status: 'paid', bcvRate: null })
    await ve.refreshPurchase(vz.workspaceId, (r as { id: string }).id)
    const after = new Date((await prisma.workspaces.findUniqueOrThrow({ where: { id: vz.workspaceId } })).paid_until!)
    expect(Math.round((after.getTime() - until.getTime()) / 86_400_000)).toBe(30)
  })

  it('expired payments grant nothing; a gateway error marks the purchase failed', async () => {
    const before = await creditBalance(vz.workspaceId)
    const r = await ve.startPurchase(vz.workspaceId, 1000, vz.userId, 'https://app.test')
    h.getPaymentStatus.mockResolvedValue({ status: 'expired', bcvRate: null })
    expect((await ve.refreshPurchase(vz.workspaceId, (r as { id: string }).id))?.status).toBe('expired')
    expect(await creditBalance(vz.workspaceId)).toBe(before)

    h.createPaymentSession.mockRejectedValueOnce(new Error('down'))
    expect(await ve.startPurchase(vz.workspaceId, 1000, vz.userId, 'https://app.test')).toMatchObject({ ok: false, error: 'gateway' })
    expect(await prisma.credit_purchases.count({ where: { workspace_id: vz.workspaceId, status: 'failed' } })).toBe(1)
  })

  it('the cron credits a payment whose webhook never came', async () => {
    const before = await creditBalance(vz.workspaceId)
    const r = await ve.startPurchase(vz.workspaceId, 1000, vz.userId, 'https://app.test')
    await prisma.credit_purchases.update({ where: { id: (r as { id: string }).id }, data: { created_at: new Date(Date.now() - 10 * 60_000) } })
    h.getPaymentStatus.mockResolvedValue({ status: 'paid', bcvRate: null })
    const out = await ve.reconcilePurchases()
    expect(out.paid).toBeGreaterThanOrEqual(1)
    expect(await creditBalance(vz.workspaceId)).toBe(before + 1000)
  })

  it('another business cannot read a purchase', async () => {
    const r = await ve.startPurchase(vz.workspaceId, 1000, vz.userId, 'https://app.test')
    expect(await ve.refreshPurchase(pe.workspaceId, (r as { id: string }).id)).toBeNull()
  })

  it('test mode (?test=true): sandbox keys, credits for a day, no plan days, out of the allied company\'s list, with the receipt', async () => {
    const { adminPurchases } = await import('./ve-purchases-admin')
    const ws0 = await prisma.workspaces.findUniqueOrThrow({ where: { id: vz.workspaceId }, select: { paid_until: true } })
    const before = await creditBalance(vz.workspaceId)
    const r = await ve.startPurchase(vz.workspaceId, 1000, vz.userId, 'https://app.test', { test: true })
    expect(r.ok).toBe(true)
    const [cfg, input] = h.createPaymentSession.mock.calls.at(-1)!
    expect(cfg).toMatchObject({ baseUrl: 'https://sandbox.example', agreementId: 'ag-test' })
    expect(input).toMatchObject({ amountCents: 600, description: expect.stringContaining('[PRUEBA]'), successUrl: expect.stringContaining('&test=true') })
    const id = (r as { id: string }).id
    expect(await prisma.credit_purchases.findUniqueOrThrow({ where: { id } })).toMatchObject({ test: true, plan_days: 0 })

    const receipt = { transaction_id: null, payer: 'Ana Pérez', document: '12345678', method: 'immediate_debit', bank: 'Banesco', reference: '1201|0.06', amount_ves: 6, bcv_rate: null, date: null, url: null }
    h.getPaymentStatus.mockResolvedValue({ status: 'paid', bcvRate: null, receipt })
    const v = await ve.refreshPurchase(vz.workspaceId, id)
    expect(v).toMatchObject({ status: 'paid', test: true, receipt })
    expect(await creditBalance(vz.workspaceId)).toBe(before + 1000)
    const lot = await prisma.credit_lots.findFirstOrThrow({ where: { workspace_id: vz.workspaceId, source: 'purchase' }, orderBy: { created_at: 'desc' } })
    const hours = (new Date(lot.expires_at).getTime() - Date.now()) / 3_600_000
    expect(hours).toBeGreaterThan(23.9)
    expect(hours).toBeLessThan(24.1)
    const ws1 = await prisma.workspaces.findUniqueOrThrow({ where: { id: vz.workspaceId }, select: { paid_until: true } })
    const ms = (d: Date | string | null) => (d ? new Date(d).getTime() : null)
    expect(ms(ws1.paid_until)).toBe(ms(ws0.paid_until))

    const now = new Date(Date.now() - 4 * 3_600_000)
    const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
    expect((await adminPurchases(month)).some((p) => p.id === id)).toBe(false)
  })

  it('an accreditation that fails later is recorded, and the paid purchase keeps its credits', async () => {
    const r = await ve.startPurchase(vz.workspaceId, 1000, vz.userId, 'https://app.test')
    const row = await prisma.credit_purchases.findUniqueOrThrow({ where: { id: (r as { id: string }).id } })
    h.getPaymentStatus.mockResolvedValue({ status: 'paid', bcvRate: null, receipt: null })
    expect(await ve.handleSessionNotice(row.session_id!, 'payment_session.paid')).toBe('paid')
    expect(await ve.handleSessionNotice(row.session_id!, 'payment_session.accreditation_to_recipient_failed')).toBe('paid')
    expect(await prisma.credit_purchases.findUniqueOrThrow({ where: { id: row.id } })).toMatchObject({ status: 'paid', last_error: expect.stringContaining('acreditación') })
  })
})
