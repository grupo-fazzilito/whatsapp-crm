import 'server-only'
import sharp from 'sharp'
import { downloadObject } from '@/lib/storage'
import { isBucket, PUBLIC_BUCKETS, storagePathFromUrl } from '@/lib/storage/paths'
import { assertPublicHost } from '@/lib/commerce/net'

// Photos for the PDF: our own files are read from storage, others fetched
// (public addresses only). Every photo is turned into a JPEG of a sensible
// size (the PDF engine reads JPEG/PNG only; WebP/AVIF/HEIC are common), with
// a small in-memory cache so the live preview stays fast.

const MAX_BYTES = 12 * 1024 * 1024
const CACHE_MAX = 300
const cache = new Map<string, Promise<Buffer | null>>()

/** A data URL (JPEG, or PNG when it has transparency) for an image, or null if it can't be read. */
export async function pdfImage(url: string, width: number): Promise<string | null> {
  const key = `${width}:${url}`
  let p = cache.get(key)
  if (!p) {
    p = load(url, width).catch((err) => {
      console.warn('[catalog-pdf] image skipped:', err instanceof Error ? err.message : err)
      return null
    })
    cache.set(key, p)
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!)
  }
  const buf = await p
  if (!buf) return null
  // PNG signature: keep transparency (logos).
  const png = buf[0] === 0x89 && buf[1] === 0x50
  return `data:image/${png ? 'png' : 'jpeg'};base64,${buf.toString('base64')}`
}

async function bytes(url: string): Promise<Buffer> {
  const own = url.match(/^\/api\/files\/([^/]+)\//)
  if (own) {
    const bucket = own[1]
    if (!isBucket(bucket) || !PUBLIC_BUCKETS.has(bucket)) throw new Error('not a public file')
    const path = storagePathFromUrl(url, bucket)
    if (!path) throw new Error('bad path')
    return (await downloadObject(bucket, path)).body
  }
  // Redirects are followed by hand so every hop is checked (no private addresses).
  let u = new URL(url)
  let res: Response | null = null
  for (let hop = 0; hop < 4; hop++) {
    if (u.protocol !== 'https:') throw new Error('https only')
    await assertPublicHost(u)
    res = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(15_000), headers: { 'user-agent': 'Whasalia/1.0 (+https://whasalia.com)' } })
    const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null
    if (!next) break
    u = new URL(next, u)
    res = null
  }
  if (!res) throw new Error('too many redirects')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) throw new Error('too large')
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > MAX_BYTES) throw new Error('too large')
  return buf
}

async function load(url: string, width: number): Promise<Buffer> {
  const img = sharp(await bytes(url), { failOn: 'none', limitInputPixels: 60_000_000 }).rotate()
  const meta = await img.metadata()
  const resized = img.resize({ width, height: width, fit: 'inside', withoutEnlargement: true })
  if (meta.hasAlpha) return resized.png({ compressionLevel: 9 }).toBuffer()
  return resized.flatten({ background: '#ffffff' }).jpeg({ quality: 78, mozjpeg: true }).toBuffer()
}
