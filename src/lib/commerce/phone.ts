// Phone numbers typed in online stores → international format. Pure.

/** Country calling code and local mobile length of the countries we sell in. */
const LOCAL: Record<string, { code: string; length: number }> = {
  PE: { code: '51', length: 9 },
  VE: { code: '58', length: 10 },
  CO: { code: '57', length: 10 },
  CL: { code: '56', length: 9 },
  MX: { code: '52', length: 10 },
  EC: { code: '593', length: 9 },
  BO: { code: '591', length: 8 },
  AR: { code: '54', length: 10 },
}

/** "987 654 321" (Peru) → "+51987654321"; already international stays; junk → null. */
export function storePhone(raw: string | null | undefined, country: string | null | undefined): string | null {
  if (!raw) return null
  const plus = raw.trim().startsWith('+') || raw.trim().startsWith('00')
  let digits = raw.replace(/\D/g, '')
  if (raw.trim().startsWith('00')) digits = digits.slice(2)
  if (!digits) return null
  const local = LOCAL[(country ?? 'PE').toUpperCase()] ?? LOCAL.PE
  if (!plus) {
    const trimmed = digits.replace(/^0+/, '')
    if (trimmed.length === local.length) digits = `${local.code}${trimmed}`
  }
  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null
}
