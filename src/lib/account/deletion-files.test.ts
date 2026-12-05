// Stored files in the purge: a storage failure is logged and never stops the DB delete.
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn() }))
vi.mock('@/lib/billing/culqi-subscriptions', () => ({ setCulqiCancel: vi.fn() }))
vi.mock('@/lib/auth/users', () => ({ deleteUser: vi.fn(async () => {}) }))
vi.mock('@/lib/storage', () => ({ removeFolder: vi.fn(async () => {}) }))
vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    workspace_members: { findMany: vi.fn(async () => [{ user_id: 'u1' }]), count: vi.fn(async () => 0) },
    workspaces: { delete: vi.fn(async () => ({})) },
    profiles: { findUnique: vi.fn(async () => ({ is_platform_admin: false })) },
  },
}))

const { removeFolder } = await import('@/lib/storage')
const { deleteUser } = await import('@/lib/auth/users')
const { prisma } = await import('@/lib/db/prisma')
const { deleteStoredFiles, deleteWorkspaceAndLoneOwners } = await import('./deletion')

describe('stored files in the purge', () => {
  beforeEach(() => vi.clearAllMocks())

  it('deletes the business folder in every workspace bucket and the profile photo folder', async () => {
    expect(await deleteStoredFiles({ workspaceId: 'ws1' })).toBe(true)
    expect(vi.mocked(removeFolder).mock.calls).toEqual([
      ['attachments', 'ws1'],
      ['catalog', 'ws1'],
      ['social', 'ws1'],
    ])
    vi.mocked(removeFolder).mockClear()
    await deleteStoredFiles({ userId: 'u1' })
    expect(vi.mocked(removeFolder).mock.calls).toEqual([['avatars', 'u1']])
  })

  it('a storage failure is logged, the other buckets and the DB delete still happen', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(removeFolder).mockImplementation(async (bucket) => {
      if (bucket === 'catalog' || bucket === 'avatars') throw new Error('bucket down')
    })
    await deleteWorkspaceAndLoneOwners('ws1')
    expect(vi.mocked(removeFolder)).toHaveBeenCalledWith('social', 'ws1')
    expect(vi.mocked(prisma.workspaces.delete)).toHaveBeenCalledWith({ where: { id: 'ws1' } })
    expect(vi.mocked(deleteUser)).toHaveBeenCalledWith('u1')
    expect(log).toHaveBeenCalledWith(expect.stringContaining('catalog/ws1'), 'bucket down')
    expect(log).toHaveBeenCalledWith(expect.stringContaining('avatars/u1'), 'bucket down')
    log.mockRestore()
  })
})
