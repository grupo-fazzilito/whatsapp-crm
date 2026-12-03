'use client';

// Departamento → provincia → distrito picker for stores in Peru. The list
// (src/lib/peru/ubigeo-data.json) is lazy-loaded, so it isn't in the
// checkout bundle. A search box finds the district by name (handy on a
// phone: no scrolling through 1,800 options) and the three native selects
// let people browse instead.

import { useEffect, useId, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { fold, loadUbigeo, type UbigeoDepartment } from '@/lib/peru/ubigeo';
import { fill, type StoreTexts } from '@/lib/store/texts';

export interface PeruPlace {
  department: string;
  province: string;
  district: string;
  ubigeo: string;
}

interface Props {
  value: PeruPlace;
  onChange: (p: PeruPlace) => void;
  t: StoreTexts['peruLocation'];
  field: string;
  label: string;
  invalid?: true;
  accent: string;
}

interface Hit {
  ubigeo: string;
  department: string;
  province: string;
  district: string;
  key: string;
  full: string;
}

const MAX_HITS = 8;

export function PeruLocation({ value, onChange, t, field, label, invalid, accent }: Props) {
  const id = useId();
  const [data, setData] = useState<UbigeoDepartment[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    let alive = true;
    loadUbigeo()
      .then((d) => alive && setData(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  // Flat list for the search, built once.
  const all = useMemo<Hit[]>(() => {
    if (!data) return [];
    const out: Hit[] = [];
    for (const [, dn, provs] of data)
      for (const [, pn, dists] of provs)
        for (const [ubigeo, name] of dists) out.push({ ubigeo, department: dn, province: pn, district: name, key: fold(name), full: fold(`${name} ${pn} ${dn}`) });
    return out;
  }, [data]);

  const hits = useMemo(() => {
    const q = fold(query);
    if (q.length < 2) return [];
    const starts: Hit[] = [];
    const contains: Hit[] = [];
    for (const h of all) {
      if (h.key.startsWith(q)) starts.push(h);
      else if (contains.length < MAX_HITS && h.full.includes(q)) contains.push(h);
      if (starts.length >= MAX_HITS) break;
    }
    return [...starts, ...contains].slice(0, MAX_HITS);
  }, [all, query]);

  const dep = data?.find((d) => d[0] === value.ubigeo.slice(0, 2)) ?? data?.find((d) => d[1] === value.department);
  const prov = dep?.[2].find((p) => p[0] === value.ubigeo.slice(0, 4)) ?? dep?.[2].find((p) => p[1] === value.province);

  // Free text fallback if the list can't be loaded (offline, blocked chunk).
  if (failed) {
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        {(['department', 'province', 'district'] as const).map((k) => (
          <div key={k}>
            <label htmlFor={`${id}-${k}`} className={label}>{t[k]}</label>
            <input
              id={`${id}-${k}`}
              className={field}
              required={k !== 'province'}
              maxLength={80}
              value={value[k]}
              onChange={(e) => onChange({ ...value, [k]: e.target.value, ubigeo: '' })}
              aria-invalid={k !== 'province' ? invalid : undefined}
            />
          </div>
        ))}
      </div>
    );
  }

  const pick = (h: Hit) => {
    onChange({ department: h.department, province: h.province, district: h.district, ubigeo: h.ubigeo });
    setQuery('');
    setOpen(false);
  };

  const listId = `${id}-list`;
  const showList = open && fold(query).length >= 2;

  return (
    <div className="space-y-4">
      <div className="relative">
        <label htmlFor={`${id}-q`} className={label}>{t.search}</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            id={`${id}-q`}
            type="search"
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={showList && hits[active] ? `${id}-o-${hits[active].ubigeo}` : undefined}
            autoComplete="off"
            enterKeyHint="search"
            className={`${field} pl-10`}
            placeholder={t.searchPlaceholder}
            disabled={!data}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (!showList || !hits.length) return;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => (a + 1) % hits.length);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => (a - 1 + hits.length) % hits.length);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                pick(hits[active]);
              } else if (e.key === 'Escape') {
                setOpen(false);
              }
            }}
          />
        </div>
        {showList && (
          <ul id={listId} role="listbox" aria-label={t.search} className="absolute inset-x-0 z-20 mt-1 max-h-72 overflow-auto rounded-xl bg-white py-1 shadow-lg ring-1 ring-slate-200">
            {hits.length === 0 ? (
              <li className="px-3.5 py-3 text-sm text-slate-500">{t.noResults}</li>
            ) : (
              hits.map((h, i) => (
                <li
                  key={h.ubigeo}
                  id={`${id}-o-${h.ubigeo}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(h)}
                  onMouseEnter={() => setActive(i)}
                  className={`cursor-pointer px-3.5 py-2.5 text-sm ${i === active ? 'bg-slate-100' : ''}`}
                >
                  <span className="block font-medium text-slate-900">{h.district}</span>
                  <span className="block text-xs text-slate-500">{h.province}, {h.department}</span>
                </li>
              ))
            )}
          </ul>
        )}
        <p className="sr-only" aria-live="polite">{showList && hits.length ? fill(t.results, { count: hits.length }) : ''}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${id}-dep`} className={label}>{t.department}</label>
          <select
            id={`${id}-dep`}
            className={field}
            required
            autoComplete="address-level1"
            disabled={!data}
            value={dep?.[0] ?? ''}
            aria-invalid={invalid}
            style={{ accentColor: accent }}
            onChange={(e) => {
              const d = data?.find((x) => x[0] === e.target.value);
              onChange({ department: d?.[1] ?? '', province: '', district: '', ubigeo: '' });
            }}
          >
            <option value="">{data ? t.choose : t.loading}</option>
            {data?.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-prov`} className={label}>{t.province}</label>
          <select
            id={`${id}-prov`}
            className={field}
            required
            autoComplete="address-level2"
            disabled={!dep}
            value={prov?.[0] ?? ''}
            aria-invalid={invalid}
            onChange={(e) => {
              const p = dep?.[2].find((x) => x[0] === e.target.value);
              onChange({ department: dep?.[1] ?? '', province: p?.[1] ?? '', district: '', ubigeo: '' });
            }}
          >
            <option value="">{t.choose}</option>
            {dep?.[2].map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-dist`} className={label}>{t.district}</label>
          <select
            id={`${id}-dist`}
            className={field}
            required
            autoComplete="address-level3"
            disabled={!prov}
            value={value.ubigeo && prov?.[2].some((d) => d[0] === value.ubigeo) ? value.ubigeo : ''}
            aria-invalid={invalid}
            onChange={(e) => {
              const d = prov?.[2].find((x) => x[0] === e.target.value);
              onChange({ department: dep?.[1] ?? '', province: prov?.[1] ?? '', district: d?.[1] ?? '', ubigeo: d?.[0] ?? '' });
            }}
          >
            <option value="">{t.choose}</option>
            {prov?.[2].map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </div>
      </div>
    </div>
  );
}
