import { describe, expect, it, vi } from 'vitest'
import { appendLink, parseShareLink, publishedStoreUrl, resolveShareLink, shareLinkPrompt } from './share-link'

const P = '3f2b6a1e-9c4d-4e8f-a1b2-c3d4e5f60718'
const site = 'https://whasalia.com/'
const published = { id: 'w1', slug: 'barberia-leo', settings: { store: { enabled: true } }, currency: 'PEN' }
const draft = { ...published, settings: { store: { enabled: false } } }

describe('share_link (AI agent shares the store or a product page)', () => {
  it('parses what the model asked for', () => {
    expect(parseShareLink({ kind: 'store' })).toEqual({ kind: 'store' })
    expect(parseShareLink({ kind: 'product', product_id: ` ${P.toUpperCase()} ` })).toEqual({ kind: 'product', product_id: P })
    expect(parseShareLink({ kind: 'product', product_id: 'Taza roja' })).toBeNull()
    expect(parseShareLink({ kind: 'product' })).toBeNull()
    expect(parseShareLink({ kind: 'web' })).toBeNull()
    expect(parseShareLink(null)).toBeNull()
    expect(parseShareLink('store')).toBeNull()
  })

  it('only a published store has a link', () => {
    expect(publishedStoreUrl(published, site)).toBe('https://whasalia.com/tienda/barberia-leo')
    expect(publishedStoreUrl(draft, site)).toBeNull()
    expect(publishedStoreUrl({ ...published, slug: null }, site)).toBeNull()
    expect(publishedStoreUrl({ ...published, settings: null }, site)).toBeNull()
  })

  it('resolves the store link', async () => {
    const inStore = vi.fn()
    expect(await resolveShareLink(published, { kind: 'store' }, site, inStore)).toEqual({ url: 'https://whasalia.com/tienda/barberia-leo', name: null })
    expect(inStore).not.toHaveBeenCalled()
  })

  it('resolves a product shown in the store to its page', async () => {
    const inStore = vi.fn().mockResolvedValue({ name: 'Cera mate' })
    expect(await resolveShareLink(published, { kind: 'product', product_id: P }, site, inStore)).toEqual({
      url: `https://whasalia.com/tienda/barberia-leo/producto/${P}`,
      name: 'Cera mate',
    })
    expect(inStore).toHaveBeenCalledWith(published, P)
  })

  it('a product the store does not show gets the store link', async () => {
    expect(await resolveShareLink(published, { kind: 'product', product_id: P }, site, async () => null)).toEqual({ url: 'https://whasalia.com/tienda/barberia-leo', name: null })
    expect(await resolveShareLink(published, { kind: 'product', product_id: P }, site, () => Promise.reject(new Error('db')))).toMatchObject({ name: null })
  })

  it('nothing when the store is not published', async () => {
    const inStore = vi.fn().mockResolvedValue({ name: 'Cera mate' })
    expect(await resolveShareLink(draft, { kind: 'store' }, site, inStore)).toBeNull()
    expect(await resolveShareLink(draft, { kind: 'product', product_id: P }, site, inStore)).toBeNull()
    expect(inStore).not.toHaveBeenCalled()
  })

  it('appends the link once', () => {
    const url = 'https://whasalia.com/tienda/x'
    expect(appendLink('Aquí tienes 👇 ', url)).toBe(`Aquí tienes 👇\n${url}`)
    expect(appendLink(`Mira ${url}`, url)).toBe(`Mira ${url}`)
    expect(appendLink('', url)).toBe(url)
  })

  it('prompt section only for a published store; product links only with a catalog', () => {
    expect(shareLinkPrompt(draft, site, true)).toBe('')
    const withProducts = shareLinkPrompt(published, site, true)
    expect(withProducts).toContain('share_link={kind:"store"}')
    expect(withProducts).toContain('kind:"product"')
    expect(withProducts).not.toContain('https://')
    expect(shareLinkPrompt(published, site, false)).not.toContain('kind:"product"')
  })
})
