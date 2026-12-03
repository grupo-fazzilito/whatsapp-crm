// Channels reused across businesses, against a real PostgreSQL.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/billing/channel-abuse
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const pg = await pgTest()

describe.skipIf(!pg)('channel registrations and abuse credits', async () => {
  if (!pg) return
  const { prisma, workspace, cleanup } = pg
  const abuse = await import('./channel-abuse')
  const credits = await import('./credits')
  const phone = `abuse-${randomUUID()}`
  let a: Awaited<ReturnType<typeof workspace>>
  let b: Awaited<ReturnType<typeof workspace>>
  let paid: Awaited<ReturnType<typeof workspace>>

  const connect = (workspaceId: string) =>
    prisma.channels.create({ data: { workspace_id: workspaceId, type: 'whatsapp', name: 'WA', external_id: phone, display_handle: '+51 999' } })

  beforeAll(async () => {
    a = await workspace({ name: 'Abuse A' })
    b = await workspace({ name: 'Abuse B' })
    paid = await workspace({ name: 'Abuse Paid' })
  })
  afterAll(async () => {
    await cleanup(a, b, paid)
    await prisma.channel_registrations.deleteMany({ where: { external_id: phone } })
    await prisma.$disconnect()
  })

  it('logs the same channel in each business, even after it is deleted', async () => {
    const ch = await connect(a.workspaceId)
    await prisma.channels.delete({ where: { id: ch.id } }) // channels are unique: A must drop it first
    await connect(b.workspaceId)
    const rows = await prisma.channel_registrations.findMany({ where: { external_id: phone }, orderBy: { first_seen_at: 'asc' } })
    expect(rows.map((r) => r.workspace_id)).toEqual([a.workspaceId, b.workspaceId])
    expect(rows[0]).toMatchObject({ type: 'whatsapp', workspace_name: 'Abuse A', owner_email: a.email, handle: '+51 999' })

    const { channels } = await abuse.reusedChannels()
    const group = channels.find((c) => c.external_id === phone)
    expect(group?.rows.map((r) => [r.workspace_id, r.connected, r.paid])).toEqual([
      [a.workspaceId, false, false],
      [b.workspaceId, true, false],
    ])
  })

  it('takes a free business credits and leaves it a notice to read once', async () => {
    expect(await credits.creditBalance(b.workspaceId)).toBeGreaterThan(0) // welcome credits
    expect(await abuse.removeAbuseCredits(b.workspaceId, null)).toMatchObject({ ok: true })
    expect(await credits.creditBalance(b.workspaceId)).toBe(0)
    expect(await abuse.pendingAbuseNotice(b.workspaceId)).toBe(true)
    expect(await abuse.pendingAbuseNotice(a.workspaceId)).toBe(false)
    await abuse.ackAbuseNotice(b.workspaceId)
    expect(await abuse.pendingAbuseNotice(b.workspaceId)).toBe(false)
  })

  it('never touches a paying business, nor one that reuses nothing', async () => {
    await prisma.token_subscriptions.create({
      data: { workspace_id: paid.workspaceId, customer_id: 'cus_abuse', subscription_id: `sub_abuse_${paid.workspaceId}`, provider: 'culqi', currency: 'PEN', tokens: 1000, price_cents: 990, status: 'active', current_period_end: new Date(Date.now() + 30 * 86_400_000) },
    })
    await prisma.channels.deleteMany({ where: { external_id: phone } })
    await connect(paid.workspaceId)
    const before = await credits.creditBalance(paid.workspaceId)
    expect(await abuse.removeAbuseCredits(paid.workspaceId, null)).toEqual({ ok: false, error: 'paid_plan' })
    expect(await credits.creditBalance(paid.workspaceId)).toBe(before)

    const lone = await workspace({ name: 'Abuse Lone' })
    try {
      expect(await abuse.removeAbuseCredits(lone.workspaceId, null)).toEqual({ ok: false, error: 'not_reused' })
    } finally {
      await cleanup(lone)
    }
  })
})
