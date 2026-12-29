// Culqi sandbox per business, against a real PostgreSQL; Culqi faked on fetch.
// The platform charges with the live keys; a business marked «Culqi sandbox»
// with the test ones, and its plan keeps that mode for every renewal.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/billing/culqi-sandbox.int.test.ts
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const pg = await pgTest()

const calls: { path: string; key: string; body: Record<string, unknown> | null }[] = []
let seq = 0

describe.skipIf(!pg)('Culqi sandbox per business', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const saved = { ...process.env }
  Object.assign(process.env, { CULQI_TEST_PUBLIC_KEY: 'pk_test_s', CULQI_TEST_SECRET_KEY: 'sk_test_s', CULQI_LIVE_PUBLIC_KEY: 'pk_live_l', CULQI_LIVE_SECRET_KEY: 'sk_live_l' })
  delete process.env.CULQI_PUBLIC_KEY
  delete process.env.CULQI_SECRET_KEY
  const realFetch = globalThis.fetch
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (!href.startsWith('https://api.culqi.com/')) return realFetch(input, init)
    const path = new URL(href).pathname
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
    const key = new Headers(init?.headers).get('authorization')?.replace('Bearer ', '') ?? ''
    calls.push({ path, key, body })
    // Like Culqi: the ids carry the mode of the secret key used.
    const mode = key.startsWith('sk_live_') ? 'live' : 'test'
    const json = (b: unknown, status = 201) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })
    if (path === '/v2/customers' && init?.method === 'GET') return json({ data: [] }, 200)
    if (path === '/v2/customers') return json({ object: 'customer', id: `cus_${mode}_${++seq}` })
    if (path === '/v2/cards') return json({ object: 'card', id: `crd_${mode}_${++seq}`, source: { last_four: '1111', iin: { card_brand: 'Visa' } } })
    if (path === '/v2/charges') return json({ object: 'charge', id: `chr_${mode}_${++seq}`, amount: body?.amount, currency_code: 'PEN', paid: true, outcome: { type: 'venta_exitosa' } })
    return json({}, 404)
  })

  const subs = await import('./culqi-subscriptions')
  let real: Awaited<ReturnType<typeof workspace>>
  let sandbox: Awaited<ReturnType<typeof workspace>>
  const details = { doc_type: 1, doc_number: '12345678', legal_name: 'Ana Pérez', email: 'ana@example.com', address: 'Av. Larco 123', city: 'Lima', phone: '987654321' }
  const sub = (id: string) => prisma.token_subscriptions.findUniqueOrThrow({ where: { workspace_id: id } })

  beforeAll(async () => {
    real = await workspace({ name: 'Culqi live' })
    sandbox = await workspace({ name: 'Culqi sandbox' })
    for (const w of [real, sandbox]) await prisma.billing_accounts.upsert({ where: { workspace_id: w.workspaceId }, create: { workspace_id: w.workspaceId, ...details }, update: details })
    await prisma.workspaces.update({ where: { id: sandbox.workspaceId }, data: { culqi_sandbox: true } })
    // Out of the monthly cron (it skips businesses waiting to be deleted): other test files time-travel it.
    await prisma.workspaces.updateMany({ where: { id: { in: [real.workspaceId, sandbox.workspaceId] } }, data: { deletion_pending_until: new Date(Date.now() + 86_400_000 * 3650) } })
  })
  afterAll(async () => {
    vi.restoreAllMocks()
    process.env = saved
    await cleanup(real)
    await cleanup(sandbox)
    await prisma.$disconnect()
  })

  it('each business gets its own public key for Culqi Checkout', async () => {
    expect(await subs.culqiCheckout(real.workspaceId)).toEqual({ mode: 'live', publicKey: 'pk_live_l' })
    expect(await subs.culqiCheckout(sandbox.workspaceId)).toEqual({ mode: 'test', publicKey: 'pk_test_s' })
  })

  it('a token of the other mode is refused before calling Culqi', async () => {
    calls.length = 0
    expect(await subs.subscribeCulqi({ workspaceId: sandbox.workspaceId, tokenId: 'tkn_live_abc' })).toMatchObject({ ok: false, error: 'invalid_token' })
    expect(await subs.subscribeCulqi({ workspaceId: real.workspaceId, tokenId: 'tkn_test_abc' })).toMatchObject({ ok: false, error: 'invalid_token' })
    expect(calls).toHaveLength(0)
  })

  it('the live business pays with the live keys, the sandbox one with the test keys', async () => {
    calls.length = 0
    expect(await subs.subscribeCulqi({ workspaceId: real.workspaceId, tokenId: 'tkn_live_abc' })).toEqual({ ok: true })
    expect(new Set(calls.map((c) => c.key))).toEqual(new Set(['sk_live_l']))
    calls.length = 0
    expect(await subs.subscribeCulqi({ workspaceId: sandbox.workspaceId, tokenId: 'tkn_test_abc' })).toEqual({ ok: true })
    expect(new Set(calls.map((c) => c.key))).toEqual(new Set(['sk_test_s']))
    expect((await sub(sandbox.workspaceId)).customer_id).toMatch(/^cus_test_/)
    expect((await sub(real.workspaceId)).customer_id).toMatch(/^cus_live_/)
  })

  it('unmarking the business does not move its plan: renewals stay in sandbox', async () => {
    await prisma.workspaces.update({ where: { id: sandbox.workspaceId }, data: { culqi_sandbox: false } })
    // A new card or «Pay now» still opens Checkout in its plan's mode.
    expect(await subs.culqiCheckout(sandbox.workspaceId)).toEqual({ mode: 'test', publicKey: 'pk_test_s' })
    calls.length = 0
    // Renewed now (only this business: the monthly cron would also take other tests' plans).
    expect(await subs.switchCulqiNow(sandbox.workspaceId)).toMatchObject({ outcome: 'renewed' })
    const charge = calls.find((c) => c.path === '/v2/charges')
    expect(charge).toMatchObject({ key: 'sk_test_s' })
    expect(String(charge?.body?.source_id)).toMatch(/^crd_test_/)
  })
})
