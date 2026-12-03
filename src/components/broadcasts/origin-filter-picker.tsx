'use client';

import { useEffect, useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useT } from '@/i18n/client';
import { ORIGIN_FILTER_SOURCES, type OriginFilter, type OriginFilterSource } from '@/lib/broadcasts/audience-model';

interface Options {
  ads: { id: string; label: string; contacts: number }[];
  links: { id: string; name: string; channel_type: string }[];
}

interface Props {
  value: OriginFilter | undefined;
  onChange: (value: OriginFilter) => void;
}

const selectCls =
  'h-9 w-full rounded-lg border border-border bg-muted px-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary';

/** «Origen» audience filter: ad (any / one), post, campaign link (any / one) or organic; first or any arrival. */
export function OriginFilterPicker({ value, onChange }: Props) {
  const t = useT();
  const ids = { source: useId(), item: useId() };
  const [options, setOptions] = useState<Options | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/broadcasts/setup?include=origins', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { origins?: Options } | null) => alive && setOptions(b?.origins ?? { ads: [], links: [] }))
      .catch(() => alive && setOptions({ ads: [], links: [] }));
    return () => {
      alive = false;
    };
  }, []);

  const f: OriginFilter = value ?? { source: 'ad', id: null, touch: 'first' };
  const set = (patch: Partial<OriginFilter>) => onChange({ ...f, ...patch });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={ids.source} className="block text-xs font-medium text-muted-foreground">
            {t('bc.origin.source')}
          </label>
          <select
            id={ids.source}
            value={f.source}
            onChange={(e) => set({ source: e.target.value as OriginFilterSource, id: null })}
            className={selectCls}
          >
            {ORIGIN_FILTER_SOURCES.map((s) => (
              <option key={s} value={s}>
                {t(`bc.origin.sources.${s}`)}
              </option>
            ))}
          </select>
        </div>

        {(f.source === 'ad' || f.source === 'link') && (
          <div className="space-y-1">
            <label htmlFor={ids.item} className="block text-xs font-medium text-muted-foreground">
              {f.source === 'ad' ? t('bc.origin.whichAd') : t('bc.origin.whichLink')}
            </label>
            {!options ? (
              <Loader2 className="size-4 animate-spin text-primary" aria-label={t('bc.s2.counting')} />
            ) : (
              <select id={ids.item} value={f.id ?? ''} onChange={(e) => set({ id: e.target.value || null })} className={selectCls}>
                <option value="">{f.source === 'ad' ? t('bc.origin.anyAd') : t('bc.origin.anyLink')}</option>
                {f.source === 'ad'
                  ? options.ads.map((a) => (
                      <option key={a.id} value={a.id}>
                        {t('bc.origin.adOption', { label: a.label.slice(0, 80), n: a.contacts })}
                      </option>
                    ))
                  : options.links.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
              </select>
            )}
            {options && f.source === 'ad' && !options.ads.length && <p className="text-xs text-muted-foreground">{t('bc.origin.noAds')}</p>}
            {options && f.source === 'link' && !options.links.length && <p className="text-xs text-muted-foreground">{t('bc.origin.noLinks')}</p>}
          </div>
        )}
      </div>

      {f.source !== 'organic' ? (
        <fieldset className="space-y-1">
          <legend className="text-xs font-medium text-muted-foreground">{t('bc.origin.when')}</legend>
          <div className="flex flex-wrap gap-4 text-sm text-foreground">
            {(['first', 'any'] as const).map((touch) => (
              <label key={touch} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`${ids.source}-touch`}
                  className="size-4 accent-[var(--primary)]"
                  checked={(f.touch ?? 'first') === touch}
                  onChange={() => set({ touch })}
                />
                {t(`bc.origin.touch.${touch}`)}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="text-xs text-muted-foreground">{t('bc.origin.organicHint')}</p>
      )}
    </div>
  );
}
