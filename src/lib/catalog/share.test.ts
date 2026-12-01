import { describe, expect, it } from 'vitest'
import { catalogShare } from './share'

const id = '11111111-1111-1111-1111-111111111111'
const upload = { path: `${id}/catalog-pdf/upload-x.pdf`, name: 'c.pdf', size: 10, at: '' }

describe('catalogShare', () => {
  it('shares the store link when the store is published', () => {
    const ws = { id, slug: 'mi-tienda', settings: { store: { enabled: true }, catalog_file: { agent: true, source: 'upload', upload } } }
    expect(catalogShare(ws, 'https://whasalia.com/', true)).toEqual({ kind: 'store', url: 'https://whasalia.com/tienda/mi-tienda' })
  })
  it('sends the PDF without a store only when turned on', () => {
    expect(catalogShare({ id, slug: 's', settings: { catalog_file: { agent: true, source: 'upload', upload } } }, 'https://x', false)).toEqual({ kind: 'pdf' })
    expect(catalogShare({ id, slug: 's', settings: { catalog_file: { agent: false, source: 'upload', upload } } }, 'https://x', true)).toBeNull()
    expect(catalogShare({ id, slug: 's', settings: {} }, 'https://x', true)).toBeNull()
  })
  it('the built PDF needs products; files of another workspace are ignored', () => {
    expect(catalogShare({ id, slug: 's', settings: { catalog_file: { agent: true } } }, 'https://x', true)).toEqual({ kind: 'pdf' })
    expect(catalogShare({ id, slug: 's', settings: { catalog_file: { agent: true } } }, 'https://x', false)).toBeNull()
    const foreign = { ...upload, path: 'other/catalog-pdf/upload-x.pdf' }
    expect(catalogShare({ id, slug: 's', settings: { catalog_file: { agent: true, source: 'upload', upload: foreign } } }, 'https://x', false)).toBeNull()
  })
})
