/** One CSP violation, trimmed to what helps find the culprit. */
export interface CspViolation {
  page: string
  directive: string
  blocked: string
  source: string | null
  line: number | null
  disposition: string
}

const str = (v: unknown, max = 300): string => (typeof v === 'string' ? v.slice(0, max) : '')
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** Strips the query string: page URLs may carry tokens or ids. */
function noQuery(url: string): string {
  const i = url.search(/[?#]/)
  return i === -1 ? url : url.slice(0, i)
}

function one(r: Record<string, unknown>): CspViolation | null {
  const directive = str(r.effectiveDirective ?? r['effective-directive'] ?? r.violatedDirective ?? r['violated-directive'], 100)
  if (!directive) return null
  const source = str(r.sourceFile ?? r['source-file'])
  return {
    page: noQuery(str(r.documentURL ?? r['document-uri'])),
    directive,
    blocked: noQuery(str(r.blockedURL ?? r['blocked-uri'])),
    source: source ? noQuery(source) : null,
    line: num(r.lineNumber ?? r['line-number']),
    disposition: str(r.disposition, 20) || 'enforce',
  }
}

/**
 * Violations from either format: `report-uri` ({"csp-report": {...}}) or
 * the Reporting API ([{type: "csp-violation", body: {...}}]).
 */
export function parseCspReports(body: unknown): CspViolation[] {
  const out: CspViolation[] = []
  if (Array.isArray(body)) {
    for (const item of body) {
      if (item && typeof item === 'object' && (item as { type?: unknown }).type === 'csp-violation') {
        const b = (item as { body?: unknown }).body
        const v = b && typeof b === 'object' ? one(b as Record<string, unknown>) : null
        if (v) out.push(v)
      }
    }
    return out
  }
  if (body && typeof body === 'object') {
    const r = (body as Record<string, unknown>)['csp-report']
    const v = r && typeof r === 'object' ? one(r as Record<string, unknown>) : null
    if (v) out.push(v)
  }
  return out
}
