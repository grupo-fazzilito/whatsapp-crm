// «Eliminar cuenta»: request, cancel and the purge 2 days later.
//   TEST_DATABASE_URL=postgresql://crm:crm@127.0.0.1:5434/crm npx vitest run src/lib/account/deletion
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { pgTest } from '@/lib/test-utils/pg'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/auth/session', () => ({ getSessionUser: vi.fn() }))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }))
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn(async () => ({ delivered: true })) }))

// Stored files go to a temp dir (local driver), checked after the purge.
const storageDir = mkdtempSync(path.join(tmpdir(), 'deletion-files-'))
process.env.STORAGE_DRIVER = 'local'
process.env.STORAGE_DIR = storageDir
afterAll(() => rmSync(storageDir, { recursive: true, force: true }))

const pg = await pgTest()

describe.skipIf(!pg)('account deletion', async () => {
  if (!pg) return
  const { prisma } = pg
  const { getSessionUser } = await import('@/lib/auth/session')
  const { sendEmail } = await import('@/lib/email/send')
  const { setPassword } = await import('@/lib/auth/users')
  const { getAccessBlock, listMemberships } = await import('@/lib/workspace/context')
  const workspacesRoute = await import('@/app/api/workspaces/route')
  const { purgeDueAccounts, requestAccountDeletion, DELETION_GRACE_MS } = await import('./deletion')
  const route = await import('@/app/api/me/delete-account/route')
  const storage = await import('@/lib/storage')
  const stored = (bucket: 'attachments' | 'catalog' | 'avatars' | 'social', p: string) =>
    storage.downloadObject(bucket, p).then(
      () => true,
      () => false,
    )

  // A: only owner of `own`, co-owner of `shared` (B's business). C: agent of `own` only.
  const a = await pg.workspace({ name: 'Solo de A' })
  const b = await pg.workspace({ name: 'Compartido' })
  const c = await pg.workspace({ name: 'De C' })
  afterAll(() => pg.cleanup(a, b, c))
  await prisma.workspace_members.create({ data: { workspace_id: b.workspaceId, user_id: a.userId, role: 'owner', status: 'active' } })
  await prisma.workspace_members.create({ data: { workspace_id: a.workspaceId, user_id: c.userId, role: 'agent', status: 'active' } })
  // B is also an agent of A's business (it must vanish from B's switcher while it is closed).
  await prisma.workspace_members.create({ data: { workspace_id: a.workspaceId, user_id: b.userId, role: 'agent', status: 'active' } })
  // C's own business is gone: C only belongs to A's.
  await prisma.workspace_members.deleteMany({ where: { workspace_id: c.workspaceId, user_id: c.userId } })
  await setPassword(a.userId, 'secreto123')
  const live = await prisma.channels.create({
    data: { workspace_id: a.workspaceId, type: 'telegram', name: 'Bot', external_id: `t-${crypto.randomUUID()}`, status: 'connected' },
  })
  const paused = await prisma.channels.create({
    data: { workspace_id: a.workspaceId, type: 'telegram', name: 'Pausado', external_id: `t-${crypto.randomUUID()}`, status: 'disconnected', status_detail: 'paused' },
  })
  await prisma.token_subscriptions.create({
    data: { workspace_id: a.workspaceId, customer_id: 'cus_test', subscription_id: `sub-${crypto.randomUUID()}`, tokens: 2000, price_cents: 3990, status: 'active', current_period_end: new Date(Date.now() + 20 * 86_400_000) },
  })
  await prisma.auth_sessions.create({ data: { id: crypto.randomUUID(), user_id: a.userId, token: crypto.randomUUID(), expires_at: new Date(Date.now() + 86_400_000) } })

  const as = (id: string, email = 'x@test.local', impersonatedBy: string | null = null) =>
    vi.mocked(getSessionUser).mockResolvedValue({ id, email, name: '', emailVerified: true, impersonatedBy })
  const post = (body: unknown) => route.POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }))

  it('lists what goes with the account and refuses a wrong confirmation or password', async () => {
    as(a.userId, a.email)
    const preview = await (await route.GET()).json()
    expect(preview.deleted.map((w: { id: string }) => w.id)).toEqual([a.workspaceId])
    expect(preview.left.map((w: { id: string }) => w.id)).toEqual([b.workspaceId])
    expect(preview.has_password).toBe(true)

    expect((await post({ password: 'secreto123', confirm: 'BORRAR' })).status).toBe(400)
    expect((await post({ confirm: 'ELIMINAR' })).status).toBe(400)
    expect((await post({ password: 'otra', confirm: 'ELIMINAR' })).status).toBe(403)
    // A platform admin opening the account can't do it.
    as(a.userId, a.email, b.userId)
    expect((await post({ password: 'secreto123', confirm: 'ELIMINAR' })).status).toBe(403)
    expect(await prisma.users.count({ where: { id: a.userId, delete_after: { not: null } } })).toBe(0)
  })

  it('marks the account, ends its sessions and closes only the business that goes with it', async () => {
    as(a.userId, a.email)
    const before = Date.now()
    const res = await post({ password: 'secreto123', confirm: 'eliminar' })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(new Date(body.delete_after).getTime()).toBeGreaterThanOrEqual(before + DELETION_GRACE_MS)
    expect(body.emailed).toBe(true)
    expect(vi.mocked(sendEmail)).toHaveBeenCalledWith(expect.objectContaining({ to: a.email, subject: expect.stringContaining('se eliminará') }))

    expect(await prisma.auth_sessions.count({ where: { user_id: a.userId } })).toBe(0)
    expect((await prisma.workspaces.findUniqueOrThrow({ where: { id: a.workspaceId } })).deletion_pending_until).not.toBeNull()
    expect((await prisma.workspaces.findUniqueOrThrow({ where: { id: b.workspaceId } })).deletion_pending_until).toBeNull()
    expect(await prisma.channels.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({ status: 'disconnected', status_detail: 'account_deletion' })
    expect(await prisma.channels.findUniqueOrThrow({ where: { id: paused.id } })).toMatchObject({ status: 'disconnected', status_detail: 'paused' })
    expect((await prisma.token_subscriptions.findUniqueOrThrow({ where: { workspace_id: a.workspaceId } })).cancel_at_period_end).toBe(true)

    // A only sees the notice; C (only in A's business) too; B keeps working.
    expect(await getAccessBlock()).toMatchObject({ kind: 'account_deletion' })
    as(c.userId)
    expect(await getAccessBlock()).toMatchObject({ kind: 'workspace_deletion', workspaceName: 'Solo de A' })
    as(b.userId)
    expect(await getAccessBlock()).toBeNull()

    // The closed business is gone from every "my businesses" list (switcher, apps), not from the notice.
    const ids = (ms: { workspace: { id: string } }[]) => ms.map((m) => m.workspace.id)
    expect(ids(await listMemberships(b.userId))).toEqual([b.workspaceId])
    expect(ids(await listMemberships(b.userId, { includeClosed: true })).sort()).toEqual([a.workspaceId, b.workspaceId].sort())
    expect(ids(await listMemberships(c.userId))).toEqual([])
    const list = await (await workspacesRoute.GET()).json()
    expect(list.workspace.id).toBe(b.workspaceId)
    expect(ids(list.memberships)).toEqual([b.workspaceId])

    // Asking again keeps the first date.
    as(a.userId, a.email)
    const again = await (await post({ password: 'secreto123', confirm: 'ELIMINAR' })).json()
    expect(again.delete_after).toBe(body.delete_after)
  })

  it('cancelling puts everything back', async () => {
    as(a.userId, a.email)
    expect(await (await route.DELETE()).json()).toEqual({ ok: true, cancelled: true })
    expect((await prisma.users.findUniqueOrThrow({ where: { id: a.userId } })).delete_after).toBeNull()
    expect((await prisma.workspaces.findUniqueOrThrow({ where: { id: a.workspaceId } })).deletion_pending_until).toBeNull()
    expect(await prisma.channels.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({ status: 'connected', status_detail: null })
    expect(await prisma.channels.findUniqueOrThrow({ where: { id: paused.id } })).toMatchObject({ status: 'disconnected', status_detail: 'paused' })
    expect((await prisma.token_subscriptions.findUniqueOrThrow({ where: { workspace_id: a.workspaceId } })).cancel_at_period_end).toBe(false)
    as(c.userId)
    expect(await getAccessBlock()).toBeNull()
    expect((await listMemberships(b.userId)).map((m) => m.workspace.id).sort()).toEqual([a.workspaceId, b.workspaceId].sort())
  })

  it('the purge waits the 2 days, then deletes the account and its own business and leaves the shared one', async () => {
    // (The route allows 5 tries per 15 minutes; this one goes straight to the request.)
    await requestAccountDeletion(a.userId)
    await prisma.assistant_chats.create({ data: { id: crypto.randomUUID(), workspace_id: b.workspaceId, user_id: a.userId } })
    const files = [
      ['attachments', `${a.workspaceId}/inbox/chat.pdf`],
      ['attachments', `${a.workspaceId}/reports/r1.pdf`],
      ['catalog', `${a.workspaceId}/products/p.jpg`],
      ['catalog', `${a.workspaceId}/catalog-pdf/catalogo.pdf`],
      ['social', `${a.workspaceId}/ig/post.jpg`],
      ['avatars', `${a.userId}/me.png`],
    ] as const
    const kept = [
      ['attachments', `${b.workspaceId}/inbox/chat.pdf`],
      ['catalog', `${b.workspaceId}/products/p.jpg`],
      ['avatars', `${c.userId}/me.png`],
      ['avatars', `${b.userId}/me.png`],
    ] as const
    for (const [bucket, p] of [...files, ...kept]) await storage.uploadObject(bucket, p, Buffer.from('x'), 'application/octet-stream', { upsert: true })

    // Before the 2 days: nothing happens.
    expect(await purgeDueAccounts(new Date(Date.now() + DELETION_GRACE_MS - 60_000))).toEqual({ purged: 0, failed: 0 })
    expect(await prisma.users.count({ where: { id: a.userId } })).toBe(1)
    expect(await prisma.workspaces.count({ where: { id: a.workspaceId } })).toBe(1)

    const out = await purgeDueAccounts(new Date(Date.now() + DELETION_GRACE_MS + 60_000))
    expect(out.purged).toBeGreaterThanOrEqual(1)
    expect(out.failed).toBe(0)
    expect(await prisma.users.count({ where: { id: a.userId } })).toBe(0)
    expect(await prisma.profiles.count({ where: { user_id: a.userId } })).toBe(0)
    expect(await prisma.auth_accounts.count({ where: { user_id: a.userId } })).toBe(0)
    expect(await prisma.assistant_chats.count({ where: { user_id: a.userId } })).toBe(0)
    expect(await prisma.workspaces.count({ where: { id: a.workspaceId } })).toBe(0)
    expect(await prisma.channels.count({ where: { workspace_id: a.workspaceId } })).toBe(0)
    // The shared business stays, with its other owner and without A.
    expect(await prisma.workspaces.count({ where: { id: b.workspaceId } })).toBe(1)
    expect(await prisma.workspace_members.findMany({ where: { workspace_id: b.workspaceId }, select: { user_id: true } })).toEqual([{ user_id: b.userId }])
    // C (only a member of A's business) keeps the account.
    expect(await prisma.users.count({ where: { id: c.userId } })).toBe(1)
    // The files of A's business and A's profile photo are gone; everyone else's stay.
    for (const [bucket, p] of files) expect(await stored(bucket, p), `${bucket}/${p}`).toBe(false)
    for (const [bucket, p] of kept) expect(await stored(bucket, p), `${bucket}/${p}`).toBe(true)
    // Idempotent: nothing left to purge for A.
    expect((await purgeDueAccounts(new Date(Date.now() + DELETION_GRACE_MS + 60_000))).failed).toBe(0)
  })
})
