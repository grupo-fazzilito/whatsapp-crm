// Search over the glossary and help center. Pure, runs in the browser: the
// page sends the index of its language and this ranks it as the visitor types.
// Accents and case are ignored ("coexistencia" finds "Coexistencia",
// "credito" finds "crédito"), every word of the query must appear somewhere,
// and a match in the title counts more than one in the body.

export interface SearchDoc {
  kind: 'term' | 'article'
  url: string
  title: string
  /** Definition (term) or summary (article). */
  short: string
  /** Every other text of the page: paragraphs, steps, bullets, headings. */
  body: string
}

export interface SearchHit {
  doc: SearchDoc
  score: number
  /** A piece of text around the first match, when the match is not in the title or summary. */
  snippet: string | null
}

/** Lowercase, no accents; one char per char so positions map back to the original. */
export function fold(text: string): string {
  let out = ''
  for (const ch of text) {
    const base = ch.normalize('NFD')[0] ?? ch
    const lower = base.toLowerCase()
    out += lower.length === 1 ? lower : ch
  }
  return out
}

/** Query words, folded; Spanish/English plurals loosened ("etiquetas" → "etiqueta"). */
export function queryWords(query: string): string[] {
  return fold(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2)
    .map((w) => (w.length > 4 && w.endsWith('es') && !w.endsWith('ces') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w))
}

const WEIGHT = { title: 10, short: 4, body: 1 }

function snippetAround(text: string, folded: string, word: string): string {
  const at = folded.indexOf(word)
  if (at < 0) return ''
  const start = Math.max(0, text.lastIndexOf(' ', Math.max(0, at - 60)) + 1)
  const end = Math.min(text.length, at + word.length + 100)
  const cut = text.indexOf(' ', end)
  return `${start > 0 ? '…' : ''}${text.slice(start, cut > 0 ? cut : text.length).trim()}${cut > 0 && cut < text.length ? '…' : ''}`
}

export interface FoldedDoc {
  doc: SearchDoc
  title: string
  short: string
  body: string
}

export function prepare(docs: SearchDoc[]): FoldedDoc[] {
  return docs.map((doc) => ({ doc, title: fold(doc.title), short: fold(doc.short), body: fold(doc.body) }))
}

/** Pages that contain every word of the query, best first. */
export function searchDocs(index: FoldedDoc[], query: string, limit = 20): SearchHit[] {
  const words = queryWords(query)
  if (!words.length) return []
  const phrase = fold(query.trim())
  const hits: SearchHit[] = []
  for (const f of index) {
    let score = 0
    let all = true
    for (const w of words) {
      const s = (f.title.includes(w) ? WEIGHT.title : 0) + (f.short.includes(w) ? WEIGHT.short : 0) + (f.body.includes(w) ? WEIGHT.body : 0)
      if (!s) {
        all = false
        break
      }
      score += s
      // A word that starts the title ("coex" → "Coexistencia") ranks first.
      if (f.title.startsWith(w)) score += 5
    }
    if (!all) continue
    if (f.title === phrase) score += 50
    else if (words.length > 1 && (f.title.includes(phrase) || f.short.includes(phrase) || f.body.includes(phrase))) score += 8
    if (f.doc.kind === 'term') score += 0.5
    const inHeader = words.every((w) => f.title.includes(w) || f.short.includes(w))
    hits.push({ doc: f.doc, score, snippet: inHeader ? null : snippetAround(f.doc.body, f.body, words.find((w) => f.body.includes(w)) ?? words[0]) })
  }
  return hits.sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title)).slice(0, limit)
}
