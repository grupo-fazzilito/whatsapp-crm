import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth/session'
import { prisma } from '@/lib/db/prisma'
import { isExpoPushToken } from '@/lib/push/expo'

// Phones of the mobile app that get push notifications.
// POST   { token: 'ExponentPushToken[…]', platform: 'ios' | 'android' } → { ok: true }
//        Registers (or moves to this user) the device; refreshes last_seen_at.
// DELETE { token } → { ok: true } (sign-out on the phone).
// Session only (no workspace): the device gets the notifications of every
// business the person belongs to.

async function readBody(req: Request): Promise<Record<string, unknown>> {
  return ((await req.json().catch(() => null)) as Record<string, unknown> | null) ?? {}
}

export async function POST(req: Request) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await readBody(req)
  const token = body.token
  const platform = body.platform
  if (!isExpoPushToken(token) || (platform !== 'ios' && platform !== 'android')) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 })
  }
  // A phone that changes hands (sign-out, sign-in as someone else) keeps its token.
  await prisma.push_devices.upsert({
    where: { token },
    create: { user_id: user.id, token, platform },
    update: { user_id: user.id, platform, last_seen_at: new Date() },
  })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: Request) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { token } = await readBody(req)
  if (typeof token !== 'string' || !token) return NextResponse.json({ error: 'invalid' }, { status: 400 })
  await prisma.push_devices.deleteMany({ where: { token, user_id: user.id } })
  return NextResponse.json({ ok: true })
}
