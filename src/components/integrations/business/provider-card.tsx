'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { HelpCircle, Loader2, Pause, Play, RefreshCw, Unplug } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { PROVIDER_CAPS, PROVIDER_FIELDS, type BusinessProvider } from '@/lib/commerce/types';

export interface IntegrationView {
  provider: BusinessProvider;
  status: 'active' | 'error' | 'paused';
  config: Record<string, unknown>;
  secrets_set: string[];
  last_products_sync_at: string | null;
  last_orders_sync_at: string | null;
  last_result: { products?: Record<string, number>; orders?: Record<string, number> } | null;
  last_error: string | null;
  syncing: boolean;
}

const STATUS_CLS = {
  active: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  error: 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300',
  paused: 'border-border bg-muted text-muted-foreground',
} as const;

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { ok: res.ok, status: res.status, data: (await res.json().catch(() => ({}))) as Record<string, string> };
}

/** One store / Odoo / Nubefact connection: its form, status, syncs. */
export function ProviderCard({ provider, integration, onChanged }: { provider: BusinessProvider; integration: IntegrationView | null; onChanged: () => void }) {
  const { t, locale } = useI18n();
  const fields = PROVIDER_FIELDS[provider];
  const caps = PROVIDER_CAPS[provider];
  const name = t(`commerce.modules.names.${provider}`);
  const [editing, setEditing] = useState(!integration);
  const [help, setHelp] = useState(false);
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {};
    for (const f of fields) if (!f.secret) v[f.key] = String(integration?.config[f.key] ?? '');
    if (provider === 'nubefact') {
      const c = integration?.config ?? {};
      v.serie_boleta = String(c.serie_boleta ?? 'B001');
      v.serie_factura = String(c.serie_factura ?? 'F001');
      v.next_boleta = String(c.next_boleta ?? 1);
      v.next_factura = String(c.next_factura ?? 1);
      v.igv = String(c.igv ?? 'gravado');
      v.igv_percent = String(c.igv_percent ?? 18);
    }
    return v;
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const fmt = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-PE', { dateStyle: 'medium', timeStyle: 'short' });
  const base = `/api/integrations/business/${provider}`;

  async function save() {
    setBusy('save');
    setError(null);
    const body: Record<string, unknown> = { ...values };
    if (provider === 'nubefact') {
      body.next_boleta = Number(values.next_boleta) || 1;
      body.next_factura = Number(values.next_factura) || 1;
      body.igv_percent = Number(values.igv_percent) || 18;
    }
    const r = await send(base, 'PUT', body);
    setBusy(null);
    if (!r.ok) {
      const code = r.data.error ?? 'generic';
      const known = ['required', 'invalid_url', 'auth', 'unreachable', 'not_found', 'bad_response', 'bad_serie', 'provider'].includes(code) ? code : 'generic';
      const msg = t(`commerce.card.errors.${known}`, { field: r.data.field ? t(`commerce.fields.${r.data.field}`) : '' });
      return setError(r.data.message && known !== 'required' ? `${msg} (${r.data.message})` : msg);
    }
    toast.success(r.data.name ? t('commerce.card.connectedAs', { name: r.data.name }) : t('commerce.card.connected'));
    setEditing(false);
    setValues((v) => {
      const next = { ...v };
      for (const f of fields) if (f.secret) delete next[f.key];
      return next;
    });
    onChanged();
  }

  async function sync(what: 'products' | 'orders') {
    setBusy(what);
    const r = await send(`${base}/sync`, 'POST', { what });
    setBusy(null);
    if (r.status === 409) return toast.info(t('commerce.card.busy'));
    if (!r.ok) return toast.error(t('commerce.card.errors.generic'));
    toast.success(t('commerce.card.syncStarted'));
    setTimeout(onChanged, 4000);
  }

  async function pause(paused: boolean) {
    setBusy('pause');
    await send(base, 'PATCH', { paused });
    setBusy(null);
    onChanged();
  }

  async function disconnect() {
    await send(base, 'DELETE');
    setConfirm(false);
    setEditing(true);
    onChanged();
  }

  const status = integration?.status;
  const res = integration?.last_result;
  return (
    <Card id={`integration-${provider}`}>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex items-center gap-2">
            {name}
            <Badge variant="outline" className={status ? STATUS_CLS[status] : STATUS_CLS.paused}>
              {status === 'active' ? t('commerce.card.connected') : status === 'error' ? t('commerce.card.error') : status === 'paused' ? t('commerce.card.paused') : t('commerce.card.notConnected')}
            </Badge>
          </CardTitle>
          <CardDescription>{t(`commerce.modules.descs.${provider}`)}</CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setHelp((h) => !h)} aria-expanded={help}>
          <HelpCircle className="size-4" aria-hidden /> {t('commerce.card.howTo')}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {help && <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">{t(`commerce.help.${provider}`)}</p>}

        {integration && !editing && (
          <div className="space-y-3 text-sm">
            {integration.last_error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-destructive">{integration.last_error}</p>}
            {(caps.products || caps.orders) && (
              <>
                <dl className="flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
                  {caps.products && (
                    <div>
                      {t('commerce.card.lastProducts', { date: integration.last_products_sync_at ? fmt.format(new Date(integration.last_products_sync_at)) : t('commerce.card.never') })}
                      {res?.products && <span className="block text-xs">{t('commerce.card.resultProducts', { created: res.products.created ?? 0, updated: res.products.updated ?? 0, missing: res.products.missing ?? 0 })}</span>}
                    </div>
                  )}
                  {caps.orders && (
                    <div>
                      {t('commerce.card.lastOrders', { date: integration.last_orders_sync_at ? fmt.format(new Date(integration.last_orders_sync_at)) : t('commerce.card.never') })}
                      {res?.orders && <span className="block text-xs">{t('commerce.card.resultOrders', { created: res.orders.created ?? 0, updated: res.orders.updated ?? 0 })}</span>}
                    </div>
                  )}
                </dl>
                <p className="text-xs text-muted-foreground">{t('commerce.card.auto')}</p>
              </>
            )}
            {provider === 'nubefact' && <p className="text-muted-foreground">{t('commerce.nubefact.about')}</p>}
            <div className="flex flex-wrap gap-2">
              {caps.products && (
                <Button variant="outline" size="sm" onClick={() => sync('products')} disabled={!!busy || integration.syncing}>
                  {busy === 'products' || integration.syncing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} {t('commerce.card.syncProducts')}
                </Button>
              )}
              {caps.orders && (
                <Button variant="outline" size="sm" onClick={() => sync('orders')} disabled={!!busy || integration.syncing}>
                  {busy === 'orders' ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} {t('commerce.card.syncOrders')}
                </Button>
              )}
              {(caps.products || caps.orders) && (
                <Button variant="ghost" size="sm" onClick={() => pause(status !== 'paused')} disabled={!!busy}>
                  {status === 'paused' ? <Play className="size-4" /> : <Pause className="size-4" />} {status === 'paused' ? t('commerce.card.resume') : t('commerce.card.pause')}
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                {t('commerce.card.edit')}
              </Button>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setConfirm(true)}>
                <Unplug className="size-4" /> {t('commerce.card.disconnect')}
              </Button>
            </div>
          </div>
        )}

        {editing && (
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            {fields.map((f) => {
              const id = `int-${provider}-${f.key}`;
              const saved = f.secret && integration?.secrets_set.includes(f.key);
              return (
                <div key={f.key} className="grid gap-1">
                  <Label htmlFor={id}>
                    {t(`commerce.fields.${f.key}`)}
                    {!f.optional && !saved && <span aria-hidden className="text-destructive"> *</span>}
                  </Label>
                  <Input
                    id={id}
                    type={f.secret ? 'password' : f.url ? 'url' : 'text'}
                    autoComplete="off"
                    placeholder={saved ? '••••••••' : f.url ? 'https://' : undefined}
                    value={values[f.key] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  />
                  {saved && <span className="text-xs text-muted-foreground">{t('commerce.card.secretSaved')}</span>}
                </div>
              );
            })}
            {provider === 'nubefact' && (
              <>
                {(['next_boleta', 'next_factura'] as const).map((k) => (
                  <div key={k} className="grid gap-1">
                    <Label htmlFor={`int-nb-${k}`}>{t(`commerce.fields.${k}`)}</Label>
                    <Input id={`int-nb-${k}`} type="number" min={1} value={values[k]} onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} />
                  </div>
                ))}
                <div className="grid gap-1">
                  <Label htmlFor="int-nb-igv">{t('commerce.fields.igv')}</Label>
                  <select id="int-nb-igv" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={values.igv} onChange={(e) => setValues((v) => ({ ...v, igv: e.target.value }))}>
                    {(['gravado', 'exonerado', 'inafecto'] as const).map((m) => (
                      <option key={m} value={m}>
                        {t(`commerce.nubefact.igvModes.${m}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="int-nb-pct">{t('commerce.fields.igv_percent')}</Label>
                  <Input id="int-nb-pct" type="number" min={1} max={30} step="0.5" value={values.igv_percent} onChange={(e) => setValues((v) => ({ ...v, igv_percent: e.target.value }))} disabled={values.igv !== 'gravado'} />
                </div>
              </>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive sm:col-span-2">
                {error}
              </p>
            )}
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={busy === 'save'}>
                {busy === 'save' ? <Loader2 className="size-4 animate-spin" /> : null} {busy === 'save' ? t('commerce.card.saving') : integration ? t('commerce.card.save') : t('commerce.card.connect')}
              </Button>
              {integration && (
                <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                  {t('commerce.card.cancel')}
                </Button>
              )}
            </div>
          </form>
        )}
      </CardContent>
      <ConfirmationDialog
        isOpen={confirm}
        onOpenChange={setConfirm}
        title={t('commerce.card.disconnectTitle', { name })}
        description={t('commerce.card.disconnectBody')}
        confirmText={t('commerce.card.disconnect')}
        cancelText={t('commerce.card.cancel')}
        variant="destructive"
        onConfirm={disconnect}
      />
    </Card>
  );
}
