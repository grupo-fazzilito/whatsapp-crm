// Builds src/lib/peru/ubigeo-data.json (departamentos → provincias →
// distritos of Peru with their INEI ubigeo) from the district CSV of
// https://github.com/jmcastagnetto/ubigeo-peru-aumentado (INEI / RENIEC
// ubigeo equivalences, MIT license; snapshot of 2022-01-24, commit a783fa6).
//
//   curl -L -o /tmp/ubigeo_distrito.csv \
//     https://raw.githubusercontent.com/jmcastagnetto/ubigeo-peru-aumentado/main/ubigeo_distrito.csv
//   node scripts/build-ubigeo.mjs /tmp/ubigeo_distrito.csv
//
// Rows without an INEI code (RENIEC-only) are skipped. Names come in
// upper case as published; they are turned into title case.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const src = process.argv[2]
if (!src) {
  console.error('usage: node scripts/build-ubigeo.mjs <ubigeo_distrito.csv>')
  process.exit(1)
}

const LOWER = new Set(['de', 'del', 'y'])
const AFTER_DE = new Set(['la', 'las', 'los', 'el'])
function titleCase(upper) {
  const words = upper.trim().toLowerCase().split(/\s+/)
  return words
    .map((w, i) => {
      if (i > 0 && (LOWER.has(w) || (AFTER_DE.has(w) && LOWER.has(words[i - 1])))) return w
      return w.replace(/(^|-)(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase())
    })
    .join(' ')
}

const lines = readFileSync(src, 'utf8').trim().split(/\r?\n/)
const head = lines.shift().split(',')
const col = (name) => head.indexOf(name)
const [cInei, cDep, cProv, cDist] = ['inei', 'departamento', 'provincia', 'distrito'].map(col)

const deps = new Map()
for (const line of lines) {
  const f = line.split(',')
  const code = f[cInei]
  if (!/^\d{6}$/.test(code)) continue
  const depCode = code.slice(0, 2)
  const provCode = code.slice(0, 4)
  if (!deps.has(depCode)) deps.set(depCode, { name: titleCase(f[cDep]), provs: new Map() })
  const dep = deps.get(depCode)
  if (!dep.provs.has(provCode)) dep.provs.set(provCode, { name: titleCase(f[cProv]), dists: [] })
  dep.provs.get(provCode).dists.push([code, titleCase(f[cDist])])
}

const byCode = (a, b) => (a[0] < b[0] ? -1 : 1)
const out = [...deps]
  .map(([code, d]) => [code, d.name, [...d.provs].map(([pc, p]) => [pc, p.name, p.dists.sort(byCode)]).sort(byCode)])
  .sort(byCode)

const provinces = out.reduce((n, d) => n + d[2].length, 0)
const districts = out.reduce((n, d) => n + d[2].reduce((m, p) => m + p[2].length, 0), 0)
console.log(`${out.length} departamentos, ${provinces} provincias, ${districts} distritos`)

const dest = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'lib', 'peru', 'ubigeo-data.json')
writeFileSync(dest, JSON.stringify(out) + '\n')
console.log('→', dest)
