'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, Contact, Loader2, Plus, RefreshCw, RotateCcw, Trash2, Unplug } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { Button, buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  CONVERSATION_MODES,
  DEFAULT_FIELD_MAP,
  DIRECTIONS,
  LOCAL_FIELDS,
  type ConversationMode,
  type Direction,
  type FieldMapping,
} from '@/lib/integrations/zoho/shared';

interface Settings {
  direction: Direction;
  conversations: ConversationMode;
  field_map: FieldMapping[];
  stage_map: Record<string, string>;
}

interface Connection {
  status: 'active' | 'invalid';
  data_center: string;
  org_name: string | null;
  user_name: string | null;
  user_email: string | null;
  settings: Settings;
  daily_credits: number;
  meta: {
    lead_fields?: { api_name: string; label: string; type: string; mandatory: boolean }[];
    deal_stages?: string[];
  };
  notifications_until: string | null;
  backfill: { phase: string; done_at?: string | null } | null;
  stats: { contacts?: number; deals?: number; notes?: number; inbound?: number };
  last_errors: { at: string; kind: string; message: string }[];
  last_sync_at: string | null;
  credits_used: number;
  paused_until: string | null;
  pending: number;
  failed: number;
}

interface Data {
  configured: boolean;
  connection: Connection | null;
  custom_fields: { id: string; field_name: string }[];
  pipelines: { id: string; name: string; stages: { id: string; name: string }[] }[];
}

const START_HREF = '/api/integrations/zoho/start';
const selectCls =
  'h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** Settings → Integrations → Zoho CRM: connection, direction, conversations, field and stage mapping, status. */
export function ZohoCard() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState<Settings & { daily_credits: number }>({
    direction: 'to_zoho',
    conversations: 'last_message',
    field_map: DEFAULT_FIELD_MAP,
    stage_map: {},
    daily_credits: 5000,
  });
  const [busy, setBusy] = useState<'save' | 'sync' | 'retry' | 'fields' | 'disconnect' | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/integrations/zoho', { cache: 'no-store' }).catch(() => null);
    if (!res?.ok) return;
    const d: Data = await res.json();
    setData(d);
    if (d.connection) setForm({ ...d.connection.settings, daily_credits: d.connection.daily_credits });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  // Back from Zoho: ?zoho=connected|error&reason=…
  useEffect(() => {
    const result = params.get('zoho');
    if (!result) return;
    if (result === 'connected') toast.success(t('zoho.connected'));
    else if (params.get('reason') === 'denied') toast.error(t('zoho.errors.denied'), { duration: 20000 });
    else toast.error(t('zoho.errors.generic'));
    const next = new URLSearchParams(params.toString());
    next.delete('zoho');
    next.delete('reason');
    router.replace(`/settings?${next.toString()}`);
  }, [params, router, t]);

  const fmt = useCallback(
    (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale === 'en' ? 'en-US' : 'es-PE', { dateStyle: 'medium', timeStyle: 'short' }) : t('zoho.status.never')),
    [locale, t],
  );

  const sourceOptions = useMemo(
    () => [
      ...LOCAL_FIELDS.map((f) => ({ value: f, label: t(`zoho.sources.${f}`) })),
      ...(data?.custom_fields ?? []).map((f) => ({ value: `cf:${f.id}`, label: `${t('zoho.mapping.custom')}: ${f.field_name}` })),
    ],
    [data?.custom_fields, t],
  );

  const post = async (url: string, body?: unknown) =>
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);

  const save = async () => {
    setBusy('save');
    const res = await fetch('/api/integrations/zoho', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, field_map: form.field_map.filter((m) => m.source && m.target) }),
    }).catch(() => null);
    setBusy(null);
    if (res?.ok) {
      toast.success(t('zoho.saved'));
      await load();
    } else toast.error(t('zoho.errors.save'));
  };

  const syncAll = async () => {
    setBusy('sync');
    const res = await post('/api/integrations/zoho/sync', { action: 'all' });
    setBusy(null);
    if (res?.ok) toast.success(t('zoho.status.syncStarted'));
    else toast.error(t('zoho.errors.generic'));
    await load();
  };

  const retry = async () => {
    setBusy('retry');
    await post('/api/integrations/zoho/sync', { action: 'retry' });
    setBusy(null);
    await load();
  };

  const reloadFields = async () => {
    setBusy('fields');
    const res = await post('/api/integrations/zoho/fields');
    setBusy(null);
    if (!res?.ok) toast.error(t('zoho.errors.generic'));
    await load();
  };

  const disconnect = async () => {
    if (!window.confirm(t('zoho.disconnectConfirm'))) return;
    setBusy('disconnect');
    await post('/api/integrations/zoho/disconnect');
    setBusy(null);
    await load();
  };

  const setMapping = (i: number, patch: Partial<FieldMapping>) =>
    setForm((f) => ({ ...f, field_map: f.field_map.map((m, j) => (j === i ? { ...m, ...patch } : m)) }));

  const c = data?.connection;
  const zohoFields = c?.meta.lead_fields ?? [];
  const stages = c?.meta.deal_stages ?? [];
  const sendsToZoho = form.direction !== 'from_zoho';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Contact className="text-primary size-5" aria-hidden /> {t('zoho.title')}
        </CardTitle>
        <CardDescription>{t('zoho.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {!data ? (
          <Loader2 className="text-muted-foreground size-5 animate-spin" aria-label={t('common.loading')} />
        ) : !data.configured && !c ? (
          <p className="text-muted-foreground text-sm">{t('zoho.notAvailable')}</p>
        ) : !c ? (
          <div className="space-y-3">
            <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
              <li>{t('zoho.how1')}</li>
              <li>{t('zoho.how2')}</li>
              <li>{t('zoho.how3')}</li>
            </ul>
            <a href={START_HREF} className={buttonVariants()}>
              {t('zoho.connect')}
            </a>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <span className="flex items-center gap-1.5 font-medium">
                {c.status === 'active' ? (
                  <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
                ) : (
                  <AlertTriangle className="size-4 text-amber-600" aria-hidden />
                )}
                {c.org_name ?? 'Zoho CRM'}
              </span>
              {(c.user_name || c.user_email) && (
                <span className="text-muted-foreground">
                  {t('zoho.user')}: {c.user_name ?? c.user_email}
                </span>
              )}
              <span className="text-muted-foreground">
                {t('zoho.dc')}: {c.data_center}
              </span>
            </div>

            {c.status === 'invalid' && (
              <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                <span className="flex-1">{t('zoho.invalid')}</span>
                <a href={START_HREF} className={buttonVariants({ size: 'sm' })}>
                  {t('zoho.reconnect')}
                </a>
              </div>
            )}

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">{t('zoho.direction.title')}</legend>
              {DIRECTIONS.map((d) => (
                <label key={d} className="flex cursor-pointer items-start gap-2 text-sm">
                  <input
                    type="radio"
                    name="zoho-direction"
                    className="mt-1"
                    checked={form.direction === d}
                    onChange={() => setForm((f) => ({ ...f, direction: d }))}
                  />
                  <span>
                    <span className="font-medium">{t(`zoho.direction.${d}`)}</span>
                    <span className="text-muted-foreground block text-xs">{t(`zoho.direction.${d}Help`)}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <fieldset className="space-y-2" disabled={!sendsToZoho}>
              <legend className="text-sm font-semibold">{t('zoho.conversations.title')}</legend>
              {!sendsToZoho && <p className="text-muted-foreground text-xs">{t('zoho.conversations.onlyOutbound')}</p>}
              {CONVERSATION_MODES.map((m) => (
                <label key={m} className="flex cursor-pointer items-start gap-2 text-sm">
                  <input
                    type="radio"
                    name="zoho-conversations"
                    className="mt-1"
                    checked={form.conversations === m}
                    onChange={() => setForm((f) => ({ ...f, conversations: m }))}
                  />
                  <span>
                    {t(`zoho.conversations.${m}`)}
                    {m === 'ai_summary' && <span className="text-muted-foreground block text-xs">{t('zoho.conversations.aiHelp')}</span>}
                  </span>
                </label>
              ))}
            </fieldset>

            <section className="space-y-2" aria-labelledby="zoho-mapping-title">
              <div className="flex flex-wrap items-center gap-2">
                <h3 id="zoho-mapping-title" className="flex-1 text-sm font-semibold">
                  {t('zoho.mapping.title')}
                </h3>
                <Button variant="outline" size="sm" onClick={reloadFields} disabled={busy !== null || c.status !== 'active'}>
                  <RefreshCw className={busy === 'fields' ? 'size-4 animate-spin' : 'size-4'} aria-hidden /> {t('zoho.mapping.reload')}
                </Button>
              </div>
              <p className="text-muted-foreground text-sm">{t('zoho.mapping.help')}</p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="text-muted-foreground border-b text-left">
                      <th scope="col" className="py-2 pr-3 font-medium">{t('zoho.mapping.local')}</th>
                      <th scope="col" className="py-2 pr-3 font-medium">{t('zoho.mapping.zoho')}</th>
                      <th scope="col" className="w-10 py-2"><span className="sr-only">{t('zoho.mapping.remove')}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.field_map.map((m, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="py-2 pr-3">
                          <label className="sr-only" htmlFor={`zoho-src-${i}`}>{t('zoho.mapping.local')}</label>
                          <select id={`zoho-src-${i}`} className={selectCls} value={m.source} onChange={(e) => setMapping(i, { source: e.target.value })}>
                            <option value="">{t('zoho.mapping.pick')}</option>
                            {sourceOptions.map((o) => (
                              <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 pr-3">
                          <label className="sr-only" htmlFor={`zoho-dst-${i}`}>{t('zoho.mapping.zoho')}</label>
                          <select id={`zoho-dst-${i}`} className={selectCls} value={m.target} onChange={(e) => setMapping(i, { target: e.target.value })}>
                            <option value="">{t('zoho.mapping.pick')}</option>
                            {!zohoFields.some((f) => f.api_name === m.target) && m.target && <option value={m.target}>{m.target}</option>}
                            {zohoFields.map((f) => (
                              <option key={f.api_name} value={f.api_name}>
                                {f.label} ({f.api_name}){f.mandatory ? ' *' : ''}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t('zoho.mapping.remove')}
                            onClick={() => setForm((f) => ({ ...f, field_map: f.field_map.filter((_, j) => j !== i) }))}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setForm((f) => ({ ...f, field_map: [...f.field_map, { source: '', target: '' }] }))}>
                  <Plus className="size-4" aria-hidden /> {t('zoho.mapping.add')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setForm((f) => ({ ...f, field_map: DEFAULT_FIELD_MAP }))}>
                  <RotateCcw className="size-4" aria-hidden /> {t('zoho.mapping.reset')}
                </Button>
              </div>
            </section>

            {data.pipelines.length > 0 && (
              <section className="space-y-2" aria-labelledby="zoho-stages-title">
                <h3 id="zoho-stages-title" className="text-sm font-semibold">{t('zoho.stages.title')}</h3>
                <p className="text-muted-foreground text-sm">{t('zoho.stages.help')}</p>
                {stages.length === 0 && <p className="text-muted-foreground text-sm">{t('zoho.stages.noStages')}</p>}
                {data.pipelines.map((p) => (
                  <div key={p.id} className="space-y-1">
                    {data.pipelines.length > 1 && <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{p.name}</p>}
                    <div className="grid gap-2 sm:grid-cols-2">
                      {p.stages.map((s) => (
                        <label key={s.id} className="flex items-center gap-2 text-sm">
                          <span className="w-1/2 truncate">{s.name}</span>
                          <select
                            className={selectCls}
                            value={form.stage_map[s.id] ?? ''}
                            onChange={(e) =>
                              setForm((f) => {
                                const stage_map = { ...f.stage_map };
                                if (e.target.value) stage_map[s.id] = e.target.value;
                                else delete stage_map[s.id];
                                return { ...f, stage_map };
                              })
                            }
                          >
                            <option value="">{t('zoho.stages.auto')}</option>
                            {stages.map((z) => (
                              <option key={z} value={z}>{z}</option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            )}

            <div className="flex flex-wrap items-end gap-3">
              <label className="space-y-1 text-sm">
                <span className="font-medium">{t('zoho.status.dailyCredits')}</span>
                <input
                  type="number"
                  min={500}
                  step={500}
                  className={`${selectCls} w-40`}
                  value={form.daily_credits}
                  onChange={(e) => setForm((f) => ({ ...f, daily_credits: Number(e.target.value) || 5000 }))}
                  aria-describedby="zoho-credits-help"
                />
              </label>
              <p id="zoho-credits-help" className="text-muted-foreground max-w-md flex-1 text-xs">{t('zoho.status.dailyHelp')}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={save} disabled={busy !== null}>
                {busy === 'save' && <Loader2 className="size-4 animate-spin" aria-hidden />} {t('zoho.save')}
              </Button>
            </div>

            <section className="space-y-2 rounded-lg border p-4" aria-labelledby="zoho-status-title">
              <h3 id="zoho-status-title" className="text-sm font-semibold">{t('zoho.status.title')}</h3>
              <dl className="grid gap-1 text-sm">
                <div className="flex flex-wrap gap-1">
                  <dt className="text-muted-foreground">{t('zoho.status.lastSync')}:</dt>
                  <dd>{fmt(c.last_sync_at)}</dd>
                </div>
              </dl>
              <p className="text-sm">
                {t('zoho.status.counters', { contacts: c.stats.contacts ?? 0, deals: c.stats.deals ?? 0, notes: c.stats.notes ?? 0, inbound: c.stats.inbound ?? 0 })}
              </p>
              <p className="text-muted-foreground text-sm">{t('zoho.status.credits', { used: c.credits_used, total: c.daily_credits })}</p>
              <p className="text-muted-foreground text-sm">
                {c.notifications_until ? t('zoho.status.notifications', { at: fmt(c.notifications_until) }) : t('zoho.status.notificationsOff')}
              </p>
              {c.paused_until && <p className="text-sm text-amber-700 dark:text-amber-300">{t('zoho.status.paused', { at: fmt(c.paused_until) })}</p>}
              <div className="flex flex-wrap gap-2 text-sm">
                {c.pending > 0 && <Badge variant="secondary">{t('zoho.status.pending', { n: c.pending })}</Badge>}
                {c.failed > 0 && <Badge variant="destructive">{t('zoho.status.failed', { n: c.failed })}</Badge>}
              </div>
              {c.backfill &&
                (c.backfill.phase === 'done' ? (
                  <p className="text-muted-foreground text-sm">{t('zoho.status.backfillDone', { at: fmt(c.backfill.done_at ?? null) })}</p>
                ) : (
                  <p className="text-sm">
                    {t('zoho.status.backfillRunning', { phase: t(`zoho.status.phases.${c.backfill.phase}`), n: c.pending })}
                  </p>
                ))}
              {c.last_errors.length > 0 && (
                <details className="text-sm">
                  <summary className="cursor-pointer font-medium">{t('zoho.status.lastErrors')}</summary>
                  <ul className="text-muted-foreground mt-2 space-y-1 text-xs">
                    {c.last_errors.map((e, i) => (
                      <li key={i}>
                        {fmt(e.at)} · {e.kind}: {e.message}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <p className="text-muted-foreground text-xs">{t('zoho.status.syncAllHelp')}</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={syncAll} disabled={busy !== null || c.status !== 'active'}>
                  <RefreshCw className={busy === 'sync' ? 'size-4 animate-spin' : 'size-4'} aria-hidden /> {t('zoho.status.syncAll')}
                </Button>
                {c.failed > 0 && (
                  <Button variant="outline" onClick={retry} disabled={busy !== null || c.status !== 'active'}>
                    <RotateCcw className="size-4" aria-hidden /> {t('zoho.status.retry')}
                  </Button>
                )}
              </div>
            </section>

            <div className="flex flex-wrap gap-2">
              {c.status === 'active' && (
                <a href={START_HREF} className={buttonVariants({ variant: 'ghost' })}>
                  {t('zoho.reconnect')}
                </a>
              )}
              <Button variant="ghost" className="text-destructive ml-auto" onClick={disconnect} disabled={busy !== null}>
                <Unplug className="size-4" aria-hidden /> {t('zoho.disconnect')}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
