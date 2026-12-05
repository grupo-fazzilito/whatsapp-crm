// removeFolder: local driver on a temp dir, and the S3 driver against a mocked client.
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const send = vi.fn()
vi.mock('@aws-sdk/client-s3', () => {
  const cmd = (type: string) =>
    class {
      type = type
      constructor(readonly input: Record<string, unknown>) {}
    }
  return {
    S3Client: class {
      send = send
    },
    ListObjectsV2Command: cmd('list'),
    DeleteObjectsCommand: cmd('delete'),
    GetObjectCommand: cmd('get'),
    HeadObjectCommand: cmd('head'),
    PutObjectCommand: cmd('put'),
  }
})

const g = globalThis as unknown as { storageDriver?: unknown }
afterEach(() => {
  delete g.storageDriver
  vi.resetModules()
  send.mockReset()
})

describe('removeFolder', () => {
  it('local: deletes the whole folder, leaves other folders, and is fine when it is already gone', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'storage-folder-'))
    process.env.STORAGE_DRIVER = 'local'
    process.env.STORAGE_DIR = dir
    try {
      const s = await import('./index')
      await s.uploadObject('catalog', 'ws1/products/a.jpg', Buffer.from('a'), 'image/jpeg')
      await s.uploadObject('catalog', 'ws1/catalog-pdf/c.pdf', Buffer.from('c'), 'application/pdf')
      await s.uploadObject('catalog', 'ws10/products/b.jpg', Buffer.from('b'), 'image/jpeg')
      await s.removeFolder('catalog', 'ws1')
      await expect(s.downloadObject('catalog', 'ws1/products/a.jpg')).rejects.toMatchObject({ code: 'not_found' })
      await expect(s.downloadObject('catalog', 'ws1/catalog-pdf/c.pdf')).rejects.toMatchObject({ code: 'not_found' })
      expect((await s.downloadObject('catalog', 'ws10/products/b.jpg')).body.toString()).toBe('b')
      await s.removeFolder('catalog', 'ws1')
      await expect(s.removeFolder('catalog', '')).rejects.toMatchObject({ code: 'invalid' })
      await expect(s.removeFolder('catalog', 'ws1/products')).rejects.toMatchObject({ code: 'invalid' })
      await expect(s.removeFolder('catalog', '..')).rejects.toMatchObject({ code: 'invalid' })
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('s3: lists the prefix and deletes page by page until nothing is left', async () => {
    process.env.STORAGE_DRIVER = 's3'
    process.env.S3_BUCKET = 'b'
    const pages = [
      { Contents: [{ Key: 'social/ws1/a.jpg' }, { Key: 'social/ws1/b.mp4' }], IsTruncated: true },
      { Contents: [{ Key: 'social/ws1/c.jpg' }], IsTruncated: false },
    ]
    send.mockImplementation(async (c: { type: string; input: Record<string, unknown> }) => (c.type === 'list' ? pages.shift() : {}))
    const s = await import('./index')
    await s.removeFolder('social', 'ws1')
    const calls = send.mock.calls.map(([c]) => [c.type, c.input])
    expect(calls).toEqual([
      ['list', { Bucket: 'b', Prefix: 'social/ws1/', MaxKeys: 1000 }],
      ['delete', { Bucket: 'b', Delete: { Objects: [{ Key: 'social/ws1/a.jpg' }, { Key: 'social/ws1/b.mp4' }], Quiet: true } }],
      ['list', { Bucket: 'b', Prefix: 'social/ws1/', MaxKeys: 1000 }],
      ['delete', { Bucket: 'b', Delete: { Objects: [{ Key: 'social/ws1/c.jpg' }], Quiet: true } }],
    ])
  })

  it('s3: an empty prefix deletes nothing; delete errors are reported', async () => {
    process.env.STORAGE_DRIVER = 's3'
    process.env.S3_BUCKET = 'b'
    send.mockResolvedValueOnce({ Contents: [], IsTruncated: false })
    let s = await import('./index')
    await s.removeFolder('attachments', 'ws1')
    expect(send).toHaveBeenCalledTimes(1)

    delete g.storageDriver
    vi.resetModules()
    send.mockReset()
    send.mockResolvedValueOnce({ Contents: [{ Key: 'attachments/ws1/a' }], IsTruncated: false }).mockResolvedValueOnce({ Errors: [{ Key: 'attachments/ws1/a', Message: 'AccessDenied' }] })
    s = await import('./index')
    await expect(s.removeFolder('attachments', 'ws1')).rejects.toThrow(/AccessDenied/)
  })
})
