// Marian's chat history: each person's chats in a business, private to them,
// deleted RETENTION_DAYS after the last message. Pure helpers here; the
// routes (/api/assistant/chats) store them.

export const RETENTION_DAYS = 30
/** Lines kept per chat (the oldest go first). */
export const MAX_LINES = 80
/** Chats listed in the history. */
export const MAX_CHATS = 50

export interface StoredLine {
  role: 'user' | 'assistant'
  content: string
  links?: { label: string; url: string; kind: 'pdf' | 'link' }[]
  error?: string
}

/** Oldest updated_at still kept. */
export function retentionCutoff(now = new Date()): Date {
  return new Date(now.getTime() - RETENTION_DAYS * 86_400_000)
}

/** Lines as stored: no confirmation tokens (they expire), bounded sizes. */
export function sanitizeLines(input: unknown): StoredLine[] {
  if (!Array.isArray(input)) return []
  const out: StoredLine[] = []
  for (const raw of input.slice(-MAX_LINES)) {
    if (!raw || typeof raw !== 'object') continue
    const l = raw as Record<string, unknown>
    if ((l.role !== 'user' && l.role !== 'assistant') || typeof l.content !== 'string') continue
    const line: StoredLine = { role: l.role, content: l.content.slice(0, 8000) }
    if (Array.isArray(l.links)) {
      const links = l.links
        .filter((x): x is { label: string; url: string; kind: 'pdf' | 'link' } => !!x && typeof x.label === 'string' && typeof x.url === 'string' && x.url.startsWith('/') && (x.kind === 'pdf' || x.kind === 'link'))
        .slice(0, 5)
        .map((x) => ({ label: x.label.slice(0, 120), url: x.url.slice(0, 500), kind: x.kind }))
      if (links.length) line.links = links
    }
    if (typeof l.error === 'string') line.error = l.error.slice(0, 40)
    out.push(line)
  }
  return out
}

/** The chat's name in the history: its first question. */
export function chatTitle(lines: StoredLine[]): string {
  const first = lines.find((l) => l.role === 'user')?.content.replace(/\s+/g, ' ').trim() ?? ''
  return first.length > 80 ? `${first.slice(0, 79)}…` : first
}
