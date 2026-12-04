import { describe, expect, it } from 'vitest'
import { searchIndex } from './index'
import { fold, prepare, queryWords, searchDocs } from './search'

const es = prepare(searchIndex('es'))
const en = prepare(searchIndex('en'))
const urls = (q: string, idx = es) => searchDocs(idx, q).map((h) => h.doc.url)

describe('docs search', () => {
  it('ignores accents and case, and loosens plurals', () => {
    expect(fold('Crédito ÁÉÍ')).toBe('credito aei')
    expect(queryWords('Etiquetas  créditos')).toEqual(['etiqueta', 'credito'])
  })

  it('finds a term by its name first', () => {
    expect(urls('coexistencia')[0]).toBe('/es/glosario/coexistencia')
    expect(urls('COEXISTENCIA')[0]).toBe('/es/glosario/coexistencia')
    expect(urls('coex')[0]).toBe('/es/glosario/coexistencia')
    expect(urls('coexistence', en)[0]).toBe('/en/glosario/coexistencia')
  })

  it('also finds pages that only mention the words in their content', () => {
    const hits = searchDocs(es, 'coexistencia')
    expect(hits.length).toBeGreaterThan(1)
    expect(hits.map((h) => h.doc.url)).toContain('/es/ayuda/conectar-whatsapp')
    const inBody = hits.find((h) => h.snippet)
    expect(fold(inBody?.snippet ?? '')).toContain('coexistencia')
  })

  it('needs every word, and accents in the query do not matter', () => {
    expect(urls('credito')).toEqual(urls('crédito'))
    expect(urls('código qr').length).toBeGreaterThan(0)
    expect(urls('coexistencia zzzzqq')).toEqual([])
  })

  it('returns nothing for an empty or one-letter query', () => {
    expect(searchDocs(es, '')).toEqual([])
    expect(searchDocs(es, 'a')).toEqual([])
  })
})
