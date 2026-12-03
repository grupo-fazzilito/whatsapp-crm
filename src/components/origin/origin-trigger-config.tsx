'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/i18n/client';
import { Input } from '@/components/ui/input';

/**
 * Automation trigger "Llega desde un anuncio o enlace": which origin fires it
 * (any, ads, posts, campaign links or one link) and optionally one ad id.
 */
export function OriginTriggerConfig({ config, onChange }: { config: Record<string, unknown>; onChange: (c: Record<string, unknown>) => void }) {
  const t = useT();
  const [links, setLinks] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    let cancelled = false;
    // Admins only; for other members the list stays empty and "any link" remains.
    fetch('/api/reports/campaign-links', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((res: { links?: { id: string; name: string }[] } | null) => {
        if (!cancelled) setLinks(res?.links ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const source = typeof config.source === 'string' ? config.source : 'any';
  const linkId = typeof config.link_id === 'string' ? config.link_id : '';
  const value = source === 'link' && linkId ? `link:${linkId}` : source;
  const select = 'w-full rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-white focus:border-primary focus:outline-none';

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-slate-400" htmlFor="origin-trigger-source">
        {t('origin.automation.source')}
      </label>
      <select
        id="origin-trigger-source"
        className={select}
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          if (v.startsWith('link:')) onChange({ source: 'link', link_id: v.slice(5) });
          else onChange({ source: v, ...(v === 'ad' || v === 'post' ? { ad_id: config.ad_id ?? '' } : {}) });
        }}
      >
        <option value="any">{t('origin.automation.any')}</option>
        <option value="ad">{t('origin.automation.anyAd')}</option>
        <option value="post">{t('origin.automation.anyPost')}</option>
        <option value="link">{t('origin.automation.anyLink')}</option>
        {links.map((l) => (
          <option key={l.id} value={`link:${l.id}`}>
            {t('origin.automation.link', { name: l.name })}
          </option>
        ))}
      </select>
      {(source === 'ad' || source === 'post') && (
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-400" htmlFor="origin-trigger-ad">
            {t('origin.automation.adId')}
          </label>
          <Input
            id="origin-trigger-ad"
            value={typeof config.ad_id === 'string' ? config.ad_id : ''}
            placeholder={t('origin.automation.adIdPlaceholder')}
            onChange={(e) => onChange({ ...config, ad_id: e.target.value })}
            className="bg-slate-800 text-white"
          />
        </div>
      )}
    </div>
  );
}
