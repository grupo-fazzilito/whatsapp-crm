// Live test against Mispidi's simulator (https://sim.mispidi.com), skipped unless
// SIM_TOKEN is set. Get keys with POST https://sim.mispidi.com/console/register
// {email, password}, create an agreement (POST /api/v1/ext/agreements), then:
//   SIM_TOKEN=<key.token> SIM_CONSOLE=<console_token> SIM_ACCOUNT=<key.account_id>
//   MISPIDI_BASE_URL=https://sim.mispidi.com MISPIDI_SHORT_NAME=… MISPIDI_PASSWORD=…
//   MISPIDI_WEBHOOK_SECRET=<key.webhook_secret> MISPIDI_AGREEMENT_ID=agr_…
//   and the same values as MISPIDI_TEST_* (test mode, ?test=true)
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/billing/mispidi.live.int.test.ts
// The simulator can't reach the fake host, so the webhook it signed is read
// from its trace and replayed to our route.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const pg = await pgTest()
const SIM = 'https://sim.mispidi.com'
const TOKEN = process.env.SIM_TOKEN!
const CONSOLE = process.env.SIM_CONSOLE!
const ACCOUNT = process.env.SIM_ACCOUNT!

const control = async (sessionId: string, outcome: string, leg = 1) => {
  const r = await fetch(`${SIM}/control/sessions/${sessionId}/outcome`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ leg, outcome }),
  })
  return { status: r.status, body: await r.json() }
}
const trace = async (sessionId: string) => {
  const r = await fetch(`${SIM}/console/trace?account_id=${ACCOUNT}&session_id=${sessionId}`, { headers: { Authorization: `Bearer ${CONSOLE}` } })
  return ((await r.json()) as { events: { type: string; payload: Record<string, unknown> }[] }).events
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe.skipIf(!pg || !TOKEN)('Mispidi simulator, live', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const mp = await import('./mispidi')
  const ve = await import('./ve-purchases')
  const { creditBalance } = await import('./credits')
  const { POST } = await import('@/app/api/billing/mispidi/webhook/route')
  let vz: Awaited<ReturnType<typeof workspace>>

  beforeAll(async () => {
    vz = await workspace({ name: 'Bodega Caracas (prueba)' })
    await prisma.workspaces.update({ where: { id: vz.workspaceId }, data: { country: 'VE' } })
  })
  afterAll(async () => {
    await cleanup(vz)
    await prisma.$disconnect()
  })

  it('config comes from the environment', () => {
    expect(mp.configFor(false)).toMatchObject({ baseUrl: SIM })
  })

  it('pays: payment page, signed webhook to our route, credits and 30 days per 1,000', async () => {
    const before = await creditBalance(vz.workspaceId)
    const r = await ve.startPurchase(vz.workspaceId, 1000, vz.userId, 'https://whasalia-sim.example')
    expect(r.ok).toBe(true)
    const id = (r as { id: string }).id
    const row = await prisma.credit_purchases.findUniqueOrThrow({ where: { id } })
    expect(row).toMatchObject({ status: 'pending', amount_cents: 600, plan_days: 30 })
    expect((await fetch((r as { payment_url: string }).payment_url)).status).toBe(200)

    expect((await mp.getPaymentStatus(mp.configFor(false)!, row.session_id!)).status).toBe('pending')
    expect((await control(row.session_id!, 'paid')).status).toBe(200)
    const st = await mp.getPaymentStatus(mp.configFor(false)!, row.session_id!)
    expect(st.status).toBe('paid')

    // The webhook Mispidi signed for this session (it could not reach our fake host): replay it to our route.
    await wait(1500)
    const events = await trace(row.session_id!)
    const cap = events.find((e) => e.type === 'webhook.attempt' && e.payload.capture)
    expect(cap).toBeTruthy()
    const p = cap!.payload as { payload: { event: string; data: unknown }; signature: string; timestamp: string }
    // The trace stores the body as JSON (keys sorted); Mispidi signs it event first.
    const raw = JSON.stringify({ event: p.payload.event, data: p.payload.data })
    const ts = p.timestamp
    const res = await POST(new Request('http://localhost/api/billing/mispidi/webhook', {
      method: 'POST', body: raw, headers: { 'content-type': 'application/json', 'spidi-signature': String(p.signature), 'spidi-timestamp': ts },
    }))
    expect(res.status).toBe(200)

    const after = await prisma.credit_purchases.findUniqueOrThrow({ where: { id } })
    expect(after.status).toBe('paid')
    expect(await creditBalance(vz.workspaceId)).toBe(before + 1000)
    const ws = await prisma.workspaces.findUniqueOrThrow({ where: { id: vz.workspaceId }, select: { paid_until: true } })
    expect((new Date(ws.paid_until!).getTime() - Date.now()) / 86_400_000).toBeGreaterThan(29.9)

    // A forged notice is refused.
    const bad = await POST(new Request('http://localhost/x', { method: 'POST', body: raw, headers: { 'spidi-signature': 'deadbeef', 'spidi-timestamp': ts } }))
    expect(bad.status).toBe(401)
  })

  it('failed and expired payments grant nothing', async () => {
    const before = await creditBalance(vz.workspaceId)
    for (const outcome of ['failed', 'expired'] as const) {
      const r = await ve.startPurchase(vz.workspaceId, 2000, vz.userId, 'https://whasalia-sim.example')
      const id = (r as { id: string }).id
      const row = await prisma.credit_purchases.findUniqueOrThrow({ where: { id } })
      expect(row.amount_cents).toBe(1200)
      expect((await control(row.session_id!, outcome)).status).toBe(200)
      const v = await ve.refreshPurchase(vz.workspaceId, id)
      expect(v?.status).toBe(outcome)
    }
    expect(await creditBalance(vz.workspaceId)).toBe(before)
  })

  it('test mode: paid on the simulator\'s own payment page, the receipt says who paid', async () => {
    const r = await ve.startPurchase(vz.workspaceId, 1000, vz.userId, 'https://whasalia-sim.example', { test: true })
    expect(r.ok).toBe(true)
    const { id, payment_url } = r as { id: string; payment_url: string }
    const form = new URLSearchParams({ metodo: 'immediate_debit', nombre: 'Ana Pérez', tipo: 'V', cedula: '12345678', telefono: '04121234567', banco: '0134', concepto: '', otp: '000000', acreditacion: 'accredited' })
    const res = await fetch(payment_url, { method: 'POST', body: form, redirect: 'manual' })
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toContain(`purchase=${id}&test=true`)
    const v = await ve.refreshPurchase(vz.workspaceId, id)
    expect(v).toMatchObject({ status: 'paid', test: true, receipt: { payer: 'Ana Pérez', document: '12345678', bank: 'Banesco', method: 'immediate_debit' } })
  })
})
