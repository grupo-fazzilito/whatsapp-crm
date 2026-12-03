'use client';

import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { CHANNEL_TYPE_LABELS } from '@/lib/channels/capabilities';
import type { ChannelType } from '@/lib/channels/types';
import { csvFileName } from '@/lib/reports/csv';
import { formatCount, formatPercent } from '@/lib/reports/format';
import type { ReportPayload } from '@/lib/reports/types';
import { formatMoney, moneyLocale } from '@/lib/workspace/countries';
import type { OriginReport, OriginRow } from '@/lib/origin/model';
import { LoadingBlock, Notice } from '@/components/business/shared';
import { BarList, StatTile } from './charts';
import { DataTable, ReportCard, type Column } from './data-table';

/**
 * "Origen de clientes": new contacts of the period by first touch. Fetches
 * its own data with the page's period and channel (every plan; admins).
 */
export function OriginSection({ query, data }: { query: string; data: ReportPayload }) {
  const { t, locale } = useI18n();
  const [state, setState] = useState<{ key: string; report: OriginReport | null; error: boolean } | null>(null);
  const params = new URLSearchParams(query);
  params.delete('agent');
  params.delete('team');
  const key = params.toString();

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/reports/origin?${key}`, { signal: ctrl.signal, cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.report) throw new Error('error');
        setState({ key, report: json.report as OriginReport, error: false });
      })
      .catch((e: Error) => {
        if (e.name !== 'AbortError') setState({ key, report: null, error: true });
      });
    return () => ctrl.abort();
  }, [key]);

  if (!state || state.key !== key) return <LoadingBlock />;
  if (state.error || !state.report) return <Notice>{t('reports.errors.generic')}</Notice>;
  const r = state.report;

  const numLocale = moneyLocale({ locale, country: data.settings.country });
  const n = (v: number) => formatCount(v, numLocale);
  const pct = (v: number | null) => formatPercent(v, numLocale);
  const money = (v: number) => formatMoney(v, data.settings.currency, numLocale);
  const file = (name: string) => csvFileName(name, data.range.fromDate, data.range.toDate);
  const count = (k: string) => r.bySource.find((s) => s.key === k)?.contacts ?? 0;
  const channelName = (k: string) => (k === 'none' ? t('origin.channelNone') : CHANNEL_TYPE_LABELS[k as ChannelType] ?? k);

  const metricCols: Column<OriginRow>[] = [
    { key: 'contacts', label: t('origin.report.cols.contacts'), align: 'right', render: (x) => n(x.contacts), csv: (x) => x.contacts },
    { key: 'converted', label: t('origin.report.cols.converted'), align: 'right', render: (x) => n(x.converted), csv: (x) => x.converted },
    { key: 'conversion', label: t('origin.report.cols.conversion'), align: 'right', render: (x) => pct(x.conversion), csv: (x) => (x.conversion === null ? '' : Math.round(x.conversion * 1000) / 10) },
    { key: 'orders', label: t('origin.report.cols.orders'), align: 'right', render: (x) => n(x.orders), csv: (x) => x.orders },
    { key: 'revenue', label: t('origin.report.cols.revenue'), align: 'right', render: (x) => money(x.revenue), csv: (x) => x.revenue },
    { key: 'deals', label: t('origin.report.cols.deals'), align: 'right', render: (x) => n(x.dealsWon), csv: (x) => x.dealsWon },
    { key: 'dealsValue', label: t('origin.report.cols.dealsValue'), align: 'right', render: (x) => money(x.dealsValue), csv: (x) => x.dealsValue },
  ];
  const table = (title: string, csv: string, rows: OriginRow[], first: Column<OriginRow>, empty = t('reports.empty')) => (
    <ReportCard title={title}>
      <DataTable<OriginRow> caption={title} csvName={file(csv)} empty={empty} rows={rows} rowKey={(x) => x.key} columns={[first, ...metricCols]} />
    </ReportCard>
  );

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t('origin.report.description')}</p>
      {r.truncated && <Notice>{t('origin.report.truncated')}</Notice>}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile label={t('origin.report.newContacts')} value={n(r.totals.contacts)} />
        <StatTile label={t('origin.report.fromAds')} value={n(count('ad') + count('post'))} sub={`${t('origin.source.ad')}: ${n(count('ad'))} · ${t('origin.source.post')}: ${n(count('post'))}`} />
        <StatTile label={t('origin.report.fromLinks')} value={n(count('link') + count('other'))} sub={`${t('origin.report.organic')}: ${n(count('organic'))}`} />
        <StatTile
          label={t('origin.report.conversion')}
          value={pct(r.totals.conversion)}
          sub={t('origin.report.conversionSub', { converted: n(r.totals.converted), total: n(r.totals.contacts) })}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <ReportCard title={t('origin.report.bySource')}>
          <BarList
            ariaLabel={t('origin.report.bySource')}
            rows={r.bySource.map((s) => ({ label: t(`origin.source.${s.key}`), value: s.contacts }))}
            formatValue={n}
          />
        </ReportCard>
        <ReportCard title={t('origin.report.revenue')} description={t('origin.report.revenueSub')}>
          <BarList
            ariaLabel={t('origin.report.revenue')}
            color="var(--rpt-s2)"
            rows={r.bySource.map((s) => ({ label: t(`origin.source.${s.key}`), value: s.revenue }))}
            formatValue={money}
          />
        </ReportCard>
      </div>
      {table(t('origin.report.bySource'), 'origen-por-tipo', r.bySource, { key: 'source', label: t('origin.report.cols.source'), render: (x) => t(`origin.source.${x.key}`) })}
      {table(t('origin.report.byChannel'), 'origen-por-canal', r.byChannel, { key: 'channel', label: t('origin.report.cols.channel'), render: (x) => channelName(x.key) })}
      {table(
        t('origin.report.byAd'),
        'origen-por-anuncio',
        r.byAd,
        {
          key: 'ad',
          label: t('origin.report.cols.ad'),
          render: (x) => (
            <span className="flex flex-col">
              <span>{x.label || t('origin.report.unknownAd')}</span>
              {x.key !== x.label && <span className="text-xs text-muted-foreground">{t('origin.adId', { id: x.key })}</span>}
            </span>
          ),
          csv: (x) => `${x.label ?? ''} (${x.key})`,
        },
        t('origin.report.noAds'),
      )}
      {table(t('origin.report.byLink'), 'origen-por-enlace', r.byLink, { key: 'link', label: t('origin.report.cols.link'), render: (x) => x.label || t('origin.report.deletedLink') }, t('origin.report.noLinks'))}
      <details className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <summary className="flex cursor-pointer items-center gap-2 font-medium text-foreground">
          <Info className="size-4" aria-hidden />
          {t('reports.definitions.title')}
        </summary>
        <div className="mt-3 flex flex-col gap-2">
          <p>{t('origin.report.defOrigin')}</p>
          <p>{t('origin.report.defAds')}</p>
          <p>{t('origin.report.filtersNote')}</p>
        </div>
      </details>
    </div>
  );
}
