import { describe, expect, it } from 'vitest'
import { CONSENT_KEY, clearAnalyticsCookies, readConsent, writeConsent } from './consent'
import { CLARITY_SCRIPT_ID, GA_SCRIPT_ID, loadClarity, loadGa, type AnalyticsDocument, type AnalyticsWindow } from './loaders'

function storage(initial: Record<string, string> = {}) {
  const m = new Map(Object.entries(initial))
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

/** A tiny document: records the scripts added to <head>. */
function fakeDoc() {
  const added: { id: string; src: string; async: boolean }[] = []
  const doc: AnalyticsDocument = {
    createElement: () => ({ async: false, src: '', id: '' }),
    getElementById: (id) => added.find((s) => s.id === id) ?? null,
    head: { appendChild: (el) => { added.push(el as (typeof added)[number]); return el } },
  }
  return { doc, added }
}

const page = (answer?: 'granted' | 'denied') => {
  const ls = storage()
  if (answer) writeConsent(ls, answer)
  const win: AnalyticsWindow = { localStorage: ls }
  return { win, ...fakeDoc() }
}

describe('cookie consent: analytics load only after «Aceptar»', () => {
  it('no answer yet: nothing is loaded (no script, no gtag, no clarity)', () => {
    const { win, doc, added } = page()
    expect(loadGa(win, doc, 'G-TEST', true)).toBeNull()
    expect(loadClarity(win, doc, 'abc123')).toBe(false)
    expect(added).toHaveLength(0)
    expect(win.gtag).toBeUndefined()
    expect(win.dataLayer).toBeUndefined()
    expect(win.clarity).toBeUndefined()
  })

  it('«Rechazar»: nothing is loaded', () => {
    const { win, doc, added } = page('denied')
    expect(loadGa(win, doc, 'G-TEST', true)).toBeNull()
    expect(loadClarity(win, doc, 'abc123')).toBe(false)
    expect(added).toHaveLength(0)
    expect(win.gtag).toBeUndefined()
  })

  it('«Aceptar»: GA4 and Clarity load, each once', () => {
    const { win, doc, added } = page('granted')
    expect(typeof loadGa(win, doc, 'G-TEST', true)).toBe('function')
    expect(loadClarity(win, doc, 'abc123')).toBe(true)
    loadGa(win, doc, 'G-TEST', false)
    loadClarity(win, doc, 'abc123')
    expect(added.map((s) => [s.id, s.src])).toEqual([
      [GA_SCRIPT_ID, 'https://www.googletagmanager.com/gtag/js?id=G-TEST'],
      [CLARITY_SCRIPT_ID, 'https://www.clarity.ms/tag/abc123'],
    ])
    expect(added.every((s) => s.async)).toBe(true)
    // gtag queued its init with page views on (the public site).
    expect(Array.from(win.dataLayer![1] as ArrayLike<unknown>)).toEqual(['config', 'G-TEST', { send_page_view: true }])
    // Calls made before Clarity's script arrives wait in its queue.
    win.clarity!('event', 'x')
    expect(win.clarity!.q).toEqual([['event', 'x']])
  })

  it('a missing ID loads nothing even with consent', () => {
    const { win, doc, added } = page('granted')
    expect(loadGa(win, doc, '', true)).toBeNull()
    expect(loadClarity(win, doc, '')).toBe(false)
    expect(added).toHaveLength(0)
  })

  it('an answer from an older version, or garbage, counts as not asked', () => {
    expect(readConsent(storage({ [CONSENT_KEY]: JSON.stringify({ v: 0, analytics: true }) }))).toBeNull()
    expect(readConsent(storage({ [CONSENT_KEY]: 'yes' }))).toBeNull()
    expect(readConsent(null)).toBeNull()
    const ls = storage()
    writeConsent(ls, 'granted')
    expect(readConsent(ls)).toBe('granted')
    writeConsent(ls, 'denied')
    expect(readConsent(ls)).toBe('denied')
  })

  it('withdrawing consent deletes the analytics cookies on the host and its parent domain', () => {
    const writes: string[] = []
    const doc = {
      get cookie() { return '_ga=GA1.1.1; _ga_QR710MFT5T=GS1; _clck=abc; session=keep; wa_locale=es' },
      set cookie(v: string) { writes.push(v) },
    }
    expect(clearAnalyticsCookies(doc, 'www.whasalia.com')).toEqual(['_ga', '_ga_QR710MFT5T', '_clck'])
    expect(writes).toContain('_ga=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.whasalia.com')
    expect(writes).toContain('_clck=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/')
    expect(writes.some((w) => w.startsWith('session='))).toBe(false)
  })
})
