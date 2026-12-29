// The super admin's daily report, against a real Postgres.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/admin/daily-digest
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
const sent: { to: string; subject: string; text: string }[] = []
let fail = false
vi.mock('@/lib/email/send', () => ({
  emailConfigured: () => true,
  sendEmail: async (m: { to: string; subject: string; text: string }) => {
    if (fail) throw new Error('mail down')
    sent.push(m)
    return { delivered: true }
  },
}))

const pg = await pgTest()

describe.skipIf(!pg)('admin daily report', async () => {
  if (!pg) return
  const p = pg.prisma
  const { sendAdminDigest, collectDigest } = await import('./daily-digest')
  const { createTranslator } = await import('@/i18n/translate')
  const ws = await pg.workspace({ name: 'Panadería Resumen' })
  const saved = await p.platform_settings.findMany({ where: { key: { in: ['admin_digest', 'admin_notifications'] } } })
  // 6:30 pm in Lima on a fixed future day, so other tests' rows stay out of the window.
  const evening = new Date('2030-03-10T23:30:00Z')
  const afternoon = new Date('2030-03-10T20:00:00Z')

  beforeEach(async () => {
    sent.length = 0
    fail = false
    await p.platform_settings.deleteMany({ where: { key: { in: ['admin_digest', 'admin_notifications'] } } })
  })
  afterAll(async () => {
    await p.platform_notifications.deleteMany({ where: { workspace_id: ws.workspaceId } })
    await p.platform_settings.deleteMany({ where: { key: { in: ['admin_digest', 'admin_notifications'] } } })
    for (const s of saved) await p.platform_settings.create({ data: { key: s.key, value: s.value as object } })
    await pg.cleanup(ws)
    await p.$disconnect()
  })

  it('collects the day: a failed payment and a channel change name their business', async () => {
    const at = new Date(evening.getTime() - 3_600_000)
    await p.platform_notifications.createMany({
      data: [
        { type: 'payment.failed', workspace_id: ws.workspaceId, data: { payment: { error: 'Fondos insuficientes' } }, created_at: at },
        { type: 'channel.disconnected', workspace_id: ws.workspaceId, data: { channel: { type: 'whatsapp' } }, created_at: at },
      ],
    })
    const sections = await collectDigest(new Date(evening.getTime() - 86_400_000), evening, createTranslator('es'))
    const by = new Map(sections.map((s) => [s.key, s]))
    expect(by.get('failed')?.items).toContain('Panadería Resumen · Fondos insuficientes')
    expect(by.get('channels')?.items).toContain('Panadería Resumen · whatsapp · desconectado')
  })

  it('waits for 6 pm Lima, sends once that day, to support@ by default', async () => {
    expect(await sendAdminDigest(afternoon)).toEqual({ sent: false, reason: 'not_yet' })
    expect(await sendAdminDigest(evening)).toEqual({ sent: true })
    expect(sent).toHaveLength(1)
    expect(sent[0].to).toBe('support@whasalia.com')
    expect(sent[0].subject).toMatch(/^Whasalia · Resumen del /)
    expect(await sendAdminDigest(new Date(evening.getTime() + 600_000))).toEqual({ sent: false, reason: 'already_sent' })
    expect(sent).toHaveLength(1)
    // The next evening: a new one, covering only what came after.
    expect(await sendAdminDigest(new Date(evening.getTime() + 86_400_000))).toEqual({ sent: true })
    expect(sent).toHaveLength(2)
  })

  it('two runs at once send it only once', async () => {
    const out = await Promise.all([sendAdminDigest(evening), sendAdminDigest(evening), sendAdminDigest(evening)])
    expect(out.filter((o) => o.sent)).toHaveLength(1)
    expect(sent).toHaveLength(1)
  })

  it('email down: the day is given back and the next run sends it', async () => {
    fail = true
    await expect(sendAdminDigest(evening)).rejects.toThrow('mail down')
    fail = false
    expect(await sendAdminDigest(new Date(evening.getTime() + 300_000))).toEqual({ sent: true })
  })

  it('email turned off in Settings → Notifications: nothing goes out', async () => {
    await p.platform_settings.create({ data: { key: 'admin_notifications', value: { email: false } } })
    expect(await sendAdminDigest(evening)).toEqual({ sent: false, reason: 'email_off' })
    expect(sent).toHaveLength(0)
  })
})
