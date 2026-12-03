import { NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { countClick, linkForRedirect } from '@/lib/origin/server'
import { isLinkCode, linkTarget } from '@/lib/origin/model'

// Public campaign link: counts the click and opens the chat (WhatsApp with
// the prefilled text and code, Instagram ig.me / Messenger m.me with ?ref=).
// Answers only with a redirect or a bare 404: nothing about the business.

const PER_IP = { limit: 60, windowMs: 60_000 }
/** One click per visitor and link per window (reloads, link previews). */
const CLICK_DEDUPE = { limit: 1, windowMs: 30 * 60_000 }

function clientIp(request: Request): string {
  return request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
}

const notFound = () => new NextResponse('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params
  const code = raw.toLowerCase()
  const ip = clientIp(request)
  if (!checkRateLimit(`campaign-link:${ip}`, PER_IP).success) {
    return new NextResponse('Too many requests', { status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } })
  }
  if (!isLinkCode(code)) return notFound()

  const found = await linkForRedirect(code).catch(() => null)
  const target = found ? linkTarget(found.link, found.channel) : null
  if (!found || !target) return notFound()

  // Link-preview bots (WhatsApp, Facebook...) fetch the URL too: not a click.
  const ua = request.headers.get('user-agent') ?? ''
  const bot = /bot|crawler|spider|facebookexternalhit|^whatsapp\/|preview|slurp|curl\/|wget/i.test(ua)
  if (!bot && checkRateLimit(`campaign-click:${found.link.id}:${ip}`, CLICK_DEDUPE).success) await countClick(found.link.id)

  return NextResponse.redirect(target, { status: 302, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })
}
