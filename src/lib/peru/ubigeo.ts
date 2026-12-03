// Peru's departamentos → provincias → distritos with their INEI ubigeo
// (6 digits: 2 departamento + 2 provincia + 2 distrito).
//
// Data: src/lib/peru/ubigeo-data.json, 25 departamentos (Callao included),
// 196 provincias and 1,892 distritos, built by scripts/build-ubigeo.mjs from
// the INEI / RENIEC ubigeo equivalence dataset
// https://github.com/jmcastagnetto/ubigeo-peru-aumentado (MIT).
//
// The JSON is ~50 KB, so it's always loaded with a dynamic import: the
// bundler puts it in its own chunk and pages only fetch it when needed.

/** [ubigeo, name] */
export type UbigeoDistrict = [string, string]
/** [4-digit code, name, districts] */
export type UbigeoProvince = [string, string, UbigeoDistrict[]]
/** [2-digit code, name, provinces] */
export type UbigeoDepartment = [string, string, UbigeoProvince[]]

export interface UbigeoPlace {
  ubigeo: string
  department: string
  province: string
  district: string
}

let cached: Promise<UbigeoDepartment[]> | null = null

export function loadUbigeo(): Promise<UbigeoDepartment[]> {
  cached ??= import('./ubigeo-data.json').then((m) => (m.default ?? m) as unknown as UbigeoDepartment[])
  // Let a failed chunk load be retried.
  cached.catch(() => (cached = null))
  return cached
}

export const isUbigeo = (v: unknown): v is string => typeof v === 'string' && /^\d{6}$/.test(v)

/** Names of a district ubigeo, or null when it isn't in the list. */
export function placeOf(data: UbigeoDepartment[], ubigeo: string): UbigeoPlace | null {
  if (!isUbigeo(ubigeo)) return null
  const dep = data.find((d) => d[0] === ubigeo.slice(0, 2))
  const prov = dep?.[2].find((p) => p[0] === ubigeo.slice(0, 4))
  const dist = prov?.[2].find((d) => d[0] === ubigeo)
  return dep && prov && dist ? { ubigeo, department: dep[1], province: prov[1], district: dist[1] } : null
}

export async function findPlace(ubigeo: string): Promise<UbigeoPlace | null> {
  return isUbigeo(ubigeo) ? placeOf(await loadUbigeo(), ubigeo) : null
}

/** For searching: no accents, lower case ("Jesús María" ~ "jesus maria"). */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
