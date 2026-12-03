'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Plug, Plus, X } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { Switch } from '@/components/ui/switch';
import { GoogleCalendarCard } from '@/components/integrations/google/google-calendar-card';
import { CalendlyCard } from '@/components/integrations/calendly/calendly-card';
import { ZohoCard } from '@/components/integrations/zoho/zoho-card';
import { ApiKeysCard } from '@/components/integrations/api/api-keys-card';
import { WebhooksCard } from '@/components/integrations/api/webhooks-card';
import {
  MODULE_GROUPS,
  moduleVisible,
  type IntegrationModule,
} from '@/lib/commerce/modules';
import type { BusinessProvider } from '@/lib/commerce/types';
import { ProviderCard, type IntegrationView } from './provider-card';

interface Data {
  integrations: IntegrationView[];
  modules: Record<string, boolean>;
  in_use: Record<string, boolean>;
}

const ORDER: IntegrationModule[] = MODULE_GROUPS.flatMap((g) => g.modules);

/**
 * Settings → Integrations: the active integrations, and a "New integration"
 * modal with the catalog of modules to switch on or off.
 */
export function IntegrationsPanel() {
  const { t } = useI18n();
  const [data, setData] = useState<Data | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [catalog, setCatalog] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/integrations/business', {
      cache: 'no-store',
    });
    if (res.ok) setData((await res.json()) as Data);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  async function toggle(m: IntegrationModule, enabled: boolean) {
    if (!data) return;
    setSaving(m);
    setData({ ...data, modules: { ...data.modules, [m]: enabled } });
    const res = await fetch('/api/integrations/business/modules', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ module: m, enabled }),
    });
    setSaving(null);
    if (!res.ok) {
      toast.error(t('commerce.card.errors.generic'));
      return load();
    }
    if (!enabled && data.in_use[m])
      toast.info(t('commerce.modules.hideConfirm'));
  }

  if (!data) {
    return (
      <div className="flex justify-center py-10">
        <Loader2
          className="text-muted-foreground size-5 animate-spin"
          aria-label="…"
        />
      </div>
    );
  }

  const visible = ORDER.filter((m) =>
    moduleVisible(m, data.modules, data.in_use)
  );
  const integration = (p: string) =>
    data.integrations.find((i) => i.provider === p) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-foreground text-lg font-semibold">
            {t('commerce.modules.activeTitle')}
          </h2>
          <p className="text-muted-foreground text-sm">
            {t('commerce.modules.activeDescription')}
          </p>
        </div>
        <Button onClick={() => setCatalog(true)}>
          <Plus className="size-4" aria-hidden /> {t('commerce.modules.add')}
        </Button>
      </div>

      {visible.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-xl">
              <Plug className="size-5" aria-hidden />
            </span>
            <p className="text-foreground font-medium">
              {t('commerce.modules.emptyTitle')}
            </p>
            <p className="text-muted-foreground max-w-sm text-sm">
              {t('commerce.modules.emptyBody')}
            </p>
            <Button variant="outline" onClick={() => setCatalog(true)}>
              <Plus className="size-4" aria-hidden />{' '}
              {t('commerce.modules.add')}
            </Button>
          </CardContent>
        </Card>
      )}

      {visible.map((m) => (
        <div key={m} id={`module-${m}`} className="scroll-mt-24">
          {m === 'google_calendar' ? (
            <GoogleCalendarCard />
          ) : m === 'calendly' ? (
            <CalendlyCard />
          ) : m === 'zoho_crm' ? (
            <ZohoCard />
          ) : m === 'api_keys' ? (
            <ApiKeysCard />
          ) : m === 'webhooks' ? (
            <WebhooksCard />
          ) : (
            <ProviderCard
              key={`${m}:${integration(m) ? 'on' : 'off'}`}
              provider={m as BusinessProvider}
              integration={integration(m)}
              onChanged={load}
            />
          )}
        </div>
      ))}

      <DialogPrimitive.Root open={catalog} onOpenChange={setCatalog}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="modal-backdrop-in fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <DialogPrimitive.Popup
            className="fixed inset-0 z-50 flex items-center justify-center p-3 outline-none sm:p-6"
            onClick={(e) => {
              // A click outside the box closes it.
              if (e.target === e.currentTarget) setCatalog(false);
            }}
          >
            <div className="border-border bg-popover text-popover-foreground flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border text-sm shadow-2xl">
              <div className="border-border flex items-start justify-between gap-3 border-b p-5">
                <div className="space-y-1">
                  <DialogPrimitive.Title className="text-foreground text-lg font-semibold">
                    {t('commerce.modules.modalTitle')}
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Description className="text-muted-foreground text-sm">
                    {t('commerce.modules.modalDescription')}
                  </DialogPrimitive.Description>
                </div>
                <DialogPrimitive.Close
                  className="text-muted-foreground hover:bg-muted hover:text-foreground rounded-md p-1"
                  aria-label={t('commerce.modules.done')}
                >
                  <X className="size-4" aria-hidden />
                </DialogPrimitive.Close>
              </div>
              <div className="flex-1 overflow-y-auto p-5">
                <div className="space-y-5">
                  {MODULE_GROUPS.map((g) => (
                    <section key={g.id} className="space-y-2">
                      <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                        {t(`commerce.modules.groups.${g.id}`)}
                      </h3>
                      <ul className="grid gap-2 sm:grid-cols-2">
                        {g.modules.map((m) => {
                          const on = moduleVisible(
                            m,
                            data.modules,
                            data.in_use
                          );
                          const id = `module-switch-${m}`;
                          return (
                            <li
                              key={m}
                              className="border-border flex items-start gap-3 rounded-lg border p-3"
                            >
                              <div className="min-w-0 flex-1">
                                <label
                                  htmlFor={id}
                                  className="text-foreground flex items-center gap-2 text-sm font-medium"
                                >
                                  {t(`commerce.modules.names.${m}`)}
                                  {data.in_use[m] && (
                                    <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                                      {t('commerce.modules.inUse')}
                                    </span>
                                  )}
                                </label>
                                <p className="text-muted-foreground mt-0.5 text-xs">
                                  {t(`commerce.modules.descs.${m}`)}
                                </p>
                              </div>
                              <Switch
                                id={id}
                                checked={on}
                                disabled={saving === m}
                                onCheckedChange={(v) => toggle(m, !!v)}
                              />
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              </div>
              <div className="border-border flex justify-end border-t p-4">
                <Button onClick={() => setCatalog(false)}>
                  {t('commerce.modules.done')}
                </Button>
              </div>
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
