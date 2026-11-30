import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const { wooOrder, wooProduct } = await import('./woocommerce')
const { vtexOrder, vtexProduct } = await import('./vtex')
const { ml, prestaImage, prestaProduct } = await import('./prestashop')
const { odooProduct } = await import('./odoo')

describe('store data → Whasalia', () => {
  it('WooCommerce product with variations and sale price', () => {
    const p = wooProduct(
      { id: 12, name: 'Polo', status: 'publish', price: '39.90', regular_price: '49.90', sku: 'P-1', manage_stock: true, stock_quantity: 8, images: [{ src: 'https://s/1.jpg' }], permalink: 'https://s/polo', short_description: '<p>Algodón &amp; más</p>' },
      [{ id: 13, attributes: [{ option: 'M' }, { option: 'Rojo' }], sku: 'P-1-M', price: '39.90', manage_stock: true, stock_quantity: 3 }],
    )
    expect(p).toMatchObject({ externalId: '12', price: 39.9, compareAtPrice: 49.9, stock: 8, images: ['https://s/1.jpg'], url: 'https://s/polo', active: true, description: 'Algodón & más' })
    expect(p.variants[0]).toMatchObject({ externalId: '13', name: 'M / Rojo', stock: 3 })
    expect(wooProduct({ id: 1, name: 'x', status: 'draft', manage_stock: false, stock_status: 'outofstock' }).stock).toBe(0)
  })

  it('WooCommerce order: status, totals with tax, customer', () => {
    const o = wooOrder(
      { id: 99, number: '1099', status: 'processing', currency: 'PEN', total: '128.00', shipping_total: '10.00', shipping_tax: '0', discount_total: '0', date_created_gmt: '2026-11-30T10:00:00', date_paid: '2026-11-30T10:01:00', billing: { first_name: 'Ana', last_name: 'Pérez', phone: '987654321', email: 'ana@x.pe', address_1: 'Av. Larco 1', city: 'Lima' }, shipping: {}, line_items: [{ name: 'Polo', quantity: 3, total: '100', total_tax: '18', sku: 'P-1', product_id: 12 }] },
      'https://s',
    )
    expect(o).toMatchObject({ externalId: '99', reference: '1099', status: 'confirmed', paid: true, total: 128, shipping: 10, customer: { name: 'Ana Pérez', phone: '987654321' }, createdAt: '2026-11-30T10:00:00Z' })
    expect(o.items[0]).toMatchObject({ quantity: 3, total: 118, unitPrice: 39.33, productExternalId: '12' })
  })

  it('VTEX search product and order (cents)', () => {
    const p = vtexProduct({ productId: '5', productName: 'Leche', link: 'https://t/leche/p', items: [{ itemId: '50', images: [{ imageUrl: 'https://i/1.jpg' }], sellers: [{ commertialOffer: { Price: 4.5, ListPrice: 5, AvailableQuantity: 20 } }] }] })
    expect(p).toMatchObject({ externalId: '5', price: 4.5, compareAtPrice: 5, stock: 20, images: ['https://i/1.jpg'], variants: [] })
    const o = vtexOrder({ orderId: 'v1-01', sequence: '501', status: 'invoiced', value: 12345, creationDate: '2026-11-30T10:00:00Z', totals: [{ id: 'Items', value: 11345 }, { id: 'Shipping', value: 1000 }, { id: 'Discounts', value: 0 }], items: [{ name: 'Leche', quantity: 2, sellingPrice: 450, productId: '5' }], clientProfileData: { firstName: 'Luis', phone: '+51999888777' } }, 'https://acc.myvtex.com')
    expect(o).toMatchObject({ status: 'shipped', paid: true, total: 123.45, shipping: 10, reference: '501', customer: { name: 'Luis', phone: '+51999888777' } })
    expect(o.items[0]).toMatchObject({ unitPrice: 4.5, total: 9 })
  })

  it('PrestaShop product: final price with tax, public image path, stock', () => {
    expect(ml([{ id: '1', value: 'Casaca' }])).toBe('Casaca')
    expect(prestaImage('https://shop.pe', 123)).toBe('https://shop.pe/img/p/1/2/3/123.jpg')
    const p = prestaProduct({ id: 7, name: [{ id: '1', value: 'Casaca' }], price: '100.000000', final: '118', reference: 'C-7', active: '1', associations: { images: [{ id: '45' }] } }, 'https://shop.pe', new Map([['7', 4]]))
    expect(p).toMatchObject({ name: 'Casaca', price: 118, stock: 4, images: ['https://shop.pe/img/p/4/5/45.jpg'], active: true })
  })

  it('Odoo product: services have no stock, no private images', () => {
    expect(odooProduct({ id: 3, name: 'Corte', type: 'service', list_price: 30, qty_available: 0 })).toMatchObject({ stock: null, price: 30, images: [] })
    expect(odooProduct({ id: 4, name: 'Shampoo', type: 'consu', list_price: 25, qty_available: 6.0, default_code: 'SH' })).toMatchObject({ stock: 6, sku: 'SH' })
  })
})
