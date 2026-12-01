// What the customer saw in the order review ("¿Confirmo el pedido?"): items,
// quantities, prices, delivery and total. Confirming only goes through when
// the cart still matches it. Pure.

export interface ReviewLine {
  productId: string
  variantId: string | null
  quantity: number
  unitPrice: number
}

export function reviewHash(lines: ReviewLine[], extra: { fulfillment?: string; address?: string; customer_name?: string; total: number }): string {
  const key = JSON.stringify([
    lines.map((l) => [l.productId, l.variantId ?? '', l.quantity, l.unitPrice]).sort(),
    extra.fulfillment ?? '',
    extra.address ?? '',
    extra.customer_name ?? '',
    extra.total,
  ])
  // FNV-1a, 32 bits: enough to tell two reviews of one cart apart.
  let h = 0x811c9dc5
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}
