'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Megaphone } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { CHANNEL_TYPE_LABELS } from '@/lib/channels/capabilities';
import type { ChannelType } from '@/lib/channels/types';
import { safeUrl, touchTitle, type TouchView } from '@/lib/origin/model';
import { cn } from '@/lib/utils';

type T = ReturnType<typeof useI18n>['t'];

/** "Anuncio «Promo 2x1» · Instagram". */
export function touchLine(touch: TouchView, t: T): string {
  const source = t(`origin.source.${touch.source_type}`);
  const channel = CHANNEL_TYPE_LABELS[touch.channel_type as ChannelType] ?? touch.channel_type;
  const title = touch.source_type === 'link' && !touch.link_name ? t('origin.report.deletedLink') : touchTitle(touch);
  return title ? t('origin.cameFromLine', { source, title, channel }) : t('origin.cameFromNoTitle', { source, channel });
}

function useTouches(contactId: string) {
  const [state, setState] = useState<{ id: string; touches: TouchView[] | null }>({ id: contactId, touches: null });
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/crm/contacts/${contactId}/origin`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((res: { touches?: TouchView[] } | null) => {
        if (!cancelled) setState({ id: contactId, touches: res?.touches ?? [] });
      });
    return () => {
      cancelled = true;
    };
  }, [contactId]);
  return state.id === contactId ? state.touches : null;
}

/**
 * Where the contact came from: the first touch in one line ("Vino de: …")
 * and, with `full`, every arrival with its date, image and link.
 */
export function ContactOrigin({ contactId, full = false, className, titleClassName }: { contactId: string; full?: boolean; className?: string; titleClassName?: string }) {
  const { t, locale } = useI18n();
  const touches = useTouches(contactId);
  if (touches === null) return null;
  const first = touches[0];
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

  return (
    <section aria-labelledby={`origin-${contactId}`} className={className}>
      <h4 id={`origin-${contactId}`} className={titleClassName ?? 'flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400'}>
        <Megaphone className="h-3 w-3" aria-hidden="true" />
        {t('origin.touchesTitle')}
      </h4>
      <p className="mt-1.5 text-sm text-slate-300">
        <span className="text-slate-400">{t('origin.cameFrom')}: </span>
        {first ? touchLine(first, t) : t('origin.organicLine')}
      </p>
      {full && touches.length > 0 && (
        <ol className="mt-2 space-y-2" aria-label={t('origin.touchesAll')}>
          {touches.map((touch, i) => {
            const image = safeUrl(touch.media_url);
            const href = safeUrl(touch.source_url);
            return (
              <li key={touch.id} className={cn('flex gap-2 rounded-lg border border-slate-700/60 bg-slate-800/60 p-2 text-xs text-slate-300')}>
                {image && (
                  // Meta's CDN image (may expire).
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-12 w-12 shrink-0 rounded object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-200">
                    {touchLine(touch, t)}
                    {i === 0 && <span className="ml-1.5 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-normal text-primary">{t('origin.firstTouch')}</span>}
                  </p>
                  {touch.body && touch.body !== touch.headline && <p className="mt-0.5 line-clamp-2 text-slate-400">{touch.body}</p>}
                  <p className="mt-0.5 flex flex-wrap gap-x-3 text-[10px] text-slate-500">
                    <time dateTime={touch.created_at}>{date(touch.created_at)}</time>
                    {(touch.source_type === 'ad' || touch.source_type === 'post') && touch.source_id && <span>{t('origin.adId', { id: touch.source_id })}</span>}
                    {href && (
                      <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-300 hover:underline">
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        {t('origin.openSource')}
                      </a>
                    )}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
