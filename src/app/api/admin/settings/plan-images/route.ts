import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import sharp from 'sharp'
import { getSessionUser } from '@/lib/auth/session'
import { isPlatformAdmin } from '@/lib/admin/guard'
import { publicUrl, removeObjects, uploadObject } from '@/lib/storage'
import { storagePathFromUrl } from '@/lib/storage/paths'
import { sniffImage } from '@/lib/storage/file-safety'
import { getPlanImages, PLAN_IMAGE_KEYS, PLAN_IMAGE_PREFIX, setPlanImage, type PlanImageKey } from '@/lib/billing/plan-images'

// Platform admin: the picture of each plan on the pricing page.

const MAX_BYTES = 8 * 1024 * 1024
const isKey = (v: unknown): v is PlanImageKey => typeof v === 'string' && (PLAN_IMAGE_KEYS as readonly string[]).includes(v)

export async function GET() {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json({ images: await getPlanImages() })
}

/** POST (multipart: plan = free | paid, file) → the image, resized to 1200 px wide (WebP). */
export async function POST(req: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const form = await req.formData().catch(() => null)
  const plan = form?.get('plan')
  const file = form?.get('file')
  if (!isKey(plan) || !(file instanceof File)) return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  if (file.size === 0 || file.size > MAX_BYTES) return NextResponse.json({ error: 'file_too_large' }, { status: 413 })
  const bytes = Buffer.from(await file.arrayBuffer())
  if (!sniffImage(bytes)) return NextResponse.json({ error: 'images_only' }, { status: 415 })
  let out: Buffer
  try {
    out = await sharp(bytes, { limitInputPixels: 60_000_000 }).rotate().resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
  } catch {
    return NextResponse.json({ error: 'images_only' }, { status: 415 })
  }
  const path = `${PLAN_IMAGE_PREFIX}${plan}-${randomUUID()}.webp`
  await uploadObject('catalog', path, out, 'image/webp')
  const before = (await getPlanImages())[plan]
  const user = await getSessionUser()
  const images = await setPlanImage(plan, publicUrl('catalog', path), user?.id ?? null)
  await removeOld(before)
  return NextResponse.json({ images })
}

/** DELETE ?plan=free|paid → the plan shows no picture. */
export async function DELETE(req: Request) {
  if (!(await isPlatformAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const plan = new URL(req.url).searchParams.get('plan')
  if (!isKey(plan)) return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  const before = (await getPlanImages())[plan]
  const user = await getSessionUser()
  const images = await setPlanImage(plan, null, user?.id ?? null)
  await removeOld(before)
  return NextResponse.json({ images })
}

async function removeOld(url: string | null) {
  const p = storagePathFromUrl(url, 'catalog')
  if (p && p.startsWith(PLAN_IMAGE_PREFIX)) await removeObjects('catalog', [p]).catch(() => undefined)
}
