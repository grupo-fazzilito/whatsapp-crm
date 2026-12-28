// Super admin notifications by email, against a real Postgres.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/admin/email-alerts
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

describe.skipIf(!pg)('admin email alerts', async () => {
  if (!pg) return
  const p = pg.prisma
  const { sendAdminEmailAlerts } = await import('./email-alerts')
  const ws = await pg.workspace({ name: 'Panadería Correo' })
  const KEY = 'admin_notifications'
  const saved = await p.platform_settings.findUnique({ where: { key: KEY } })

  const add = (type: string, data: object = {}, ago = 0) =>
    p.platform_notifications.create({ data: { type, workspace_id: ws.workspaceId, data, created_at: new Date(Date.now() - ago) } })

  beforeEach(async () => {
    sent.length = 0
    fail = false
    // Only this test's rows are pending.
    await p.platform_notifications.updateMany({ where: { emailed_at: null }, data: { emailed_at: new Date() } })
    await p.platform_settings.deleteMany({ where: { key: KEY } })
  })
  afterAll(async () => {
    await p.platform_notifications.deleteMany({ where: { workspace_id: ws.workspaceId } })
    await p.platform_settings.deleteMany({ where: { key: KEY } })
    if (saved) await p.platform_settings.create({ data: { key: KEY, value: saved.value as object } })
    await pg.cleanup(ws)
  })

  it('sends the pending ones once, in one email to support@, with the business name', async () => {
    await add('ticket.created', { ticket: { number: 7, subject: 'No llegan mensajes' } })
    await add('payment.failed', { payment: { amount: 39.99, error: 'card_declined' } })
    expect(await sendAdminEmailAlerts()).toEqual({ sent: 2, skipped: 0 })
    expect(sent).toHaveLength(1)
    expect(sent[0].to).toBe('support@whasalia.com')
    expect(sent[0].subject).toContain('2')
    expect(sent[0].text).toContain('Nuevo ticket #7')
    expect(sent[0].text).toContain('Panadería Correo · S/ 39.99 · card_declined')
    expect(await sendAdminEmailAlerts()).toEqual({ sent: 0, skipped: 0 })
    expect(sent).toHaveLength(1)
  })

  it('skips turned-off types and old ones; honors the address and the email switch', async () => {
    await p.platform_settings.create({ data: { key: KEY, value: { disabled: ['channel.connected'], email: true, email_to: 'alertas@whasalia.com' } } })
    await add('channel.connected', { channel: { type: 'whatsapp' } })
    await add('workspace.created', {}, 2 * 86_400_000)
    await add('complaint.created', { complaint: { number: 3, consumer_name: 'Ana', email: 'ana@x.pe' } })
    expect(await sendAdminEmailAlerts()).toEqual({ sent: 1, skipped: 2 })
    expect(sent[0].to).toBe('alertas@whasalia.com')
    expect(sent[0].subject).toBe('Whasalia · Nuevo reclamo N.º 3')

    await p.platform_settings.update({ where: { key: KEY }, data: { value: { disabled: [], email: false } } })
    await add('ticket.created', { ticket: { number: 8, subject: 'x' } })
    expect(await sendAdminEmailAlerts()).toEqual({ sent: 0, skipped: 1 })
    expect(sent).toHaveLength(1)
  })

  it('a failed send is retried on the next run', async () => {
    await add('ticket.created', { ticket: { number: 9, subject: 'Reintento' } })
    fail = true
    await expect(sendAdminEmailAlerts()).rejects.toThrow('mail down')
    fail = false
    expect(await sendAdminEmailAlerts()).toEqual({ sent: 1, skipped: 0 })
    expect(sent[0].text).toContain('#9')
  })
})
