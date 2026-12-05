'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ExternalLink, Loader2, Send } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { Button } from '@/components/ui/button';

interface Info {
  push_to: string | null;
  odoo: boolean;
  odoo_order_id: string | null;
  /** The quotation in the business's Odoo, once sent. */
  odoo_url: string | null;
  source: string;
  external_source: string | null;
  external_id: string | null;
  external_url: string | null;
}

const STORE_NAMES: Record<string, string> = { woocommerce: 'WooCommerce', vtex: 'VTEX', prestashop: 'PrestaShop' };

async function call<T>(url: string, post = false): Promise<{ ok: boolean; data: T }> {
  const res = await fetch(url, { method: post ? 'POST' : 'GET', cache: 'no-store' });
  return { ok: res.ok, data: (await res.json().catch(() => ({}))) as T };
}

/** Order detail: send to the connected store / Odoo, link to the store order. Hidden when nothing applies. */
export function OrderIntegrations({ orderId }: { orderId: string }) {
  const { t } = useI18n();
  const [info, setInfo] = useState<Info | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await call<Info>(`/api/orders/${orderId}/store`);
    if (r.ok) setInfo(r.data);
  }, [orderId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  if (!info) return null;
  const inStore = info.external_id && info.external_source ? STORE_NAMES[info.external_source] : null;
  const canPush = !!info.push_to && info.source !== 'external' && !info.external_id;
  if (!canPush && !info.odoo && !info.external_url) return null;
  const store = info.push_to ? STORE_NAMES[info.push_to] : '';

  async function push() {
    setBusy('store');
    const r = await call<{ reference?: string; message?: string; error?: string }>(`/api/orders/${orderId}/store`, true);
    setBusy(null);
    if (!r.ok) return toast.error(t('commerce.order.error', { message: r.data.message ?? r.data.error ?? '' }));
    toast.success(t('commerce.order.pushed', { store }));
    await load();
  }

  async function toOdoo() {
    setBusy('odoo');
    const r = await call<{ name?: string; message?: string; error?: string }>(`/api/orders/${orderId}/odoo`, true);
    setBusy(null);
    if (!r.ok) return toast.error(t('commerce.order.error', { message: r.data.message ?? r.data.error ?? '' }));
    toast.success(`${t('commerce.order.odooSent')}${r.data.name ? ` (${r.data.name})` : ''}`);
    await load();
  }

  return (
    <section className="grid gap-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('commerce.order.title')}</h3>
      <div className="flex flex-wrap items-center gap-2">
        {canPush && (
          <Button variant="outline" size="sm" onClick={push} disabled={!!busy} title={t('commerce.order.pushHint')}>
            {busy === 'store' ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} {t('commerce.order.push', { store })}
          </Button>
        )}
        {info.odoo &&
          (info.odoo_order_id ? (
            <>
              <span className="text-xs text-muted-foreground">✓ {t('commerce.order.odooSent')}</span>
              {info.odoo_url && (
                <a href={info.odoo_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                  <ExternalLink className="size-3.5" aria-hidden /> {t('commerce.order.odooOpen')}
                </a>
              )}
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={toOdoo} disabled={!!busy}>
              {busy === 'odoo' ? <Loader2 className="size-4 animate-spin" /> : null} {t('commerce.order.odoo')}
            </Button>
          ))}
        {info.external_url && (
          <a href={info.external_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
            <ExternalLink className="size-3.5" aria-hidden /> {inStore ? t('commerce.order.pushedAs', { store: inStore, ref: info.external_id ?? '' }) : t('commerce.order.storeOrder')}
          </a>
        )}
      </div>
    </section>
  );
}
