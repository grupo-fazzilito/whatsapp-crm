import { checkRateLimit } from '@/lib/rate-limit'
import { parseCspReports } from '@/lib/security/csp-report'

/**
 * POST /api/csp-report (public) — browsers send CSP violations here
 * (`report-uri` → application/csp-report, `report-to` →
 * application/reports+json). Logged one line each so they show up in the
 * Railway logs; nothing is stored. Always 204.
 */
export async function POST(request: Request) {
  const ip = request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!checkRateLimit(`csp-report:${ip}`, { limit: 30, windowMs: 60_000 }).success) return new Response(null, { status: 204 })

  const text = await request.text().catch(() => '')
  if (text.length > 64_000) return new Response(null, { status: 204 })
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return new Response(null, { status: 204 })
  }
  for (const r of parseCspReports(body).slice(0, 10)) {
    console.warn('[csp] violation', JSON.stringify(r))
  }
  return new Response(null, { status: 204 })
}
