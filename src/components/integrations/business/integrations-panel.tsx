'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { GoogleCalendarCard } from '@/components/integrations/google/google-calendar-card';
import { CalendlyCard } from '@/components/integrations/calendly/calendly-card';
import { ApiKeysCard } from '@/components/integrations/api/api-keys-card';
import { WebhooksCard } from '@/components/integrations/api/webhooks-card';
import { MODULE_GROUPS, moduleVisible, type IntegrationModule } from '@/lib/commerce/modules';
import type { BusinessProvider } from '@/lib/commerce/types';
import { ProviderCard, type IntegrationView } from './provider-card';

interface Data {
  integrations: IntegrationView[];
  modules: Record<string, boolean>;
  in_use: Record<string, boolean>;
}

const ORDER: IntegrationModule[] = MODULE_GROUPS.flatMap((g) => g.modules);

/**
 * Settings → Integrations: a catalog of integration modules the business
 * switches on; only the ones on (or already in use) show their settings.
 */
export function IntegrationsPanel() {
  const { t } = useI18n();
  const [data, setData] = useState<Data | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/integrations/business', { cache: 'no-store' });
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
    const res = await fetch('/api/integrations/business/modules', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ module: m, enabled }) });
    setSaving(null);
    if (!res.ok) {
      toast.error(t('commerce.card.errors.generic'));
      return load();
    }
    if (!enabled && data.in_use[m]) toast.info(t('commerce.modules.hideConfirm'));
    if (enabled) setTimeout(() => document.getElementById(`module-${m}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  }

  if (!data) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="…" />
      </div>
    );
  }

  const visible = ORDER.filter((m) => moduleVisible(m, data.modules, data.in_use));
  const integration = (p: string) => data.integrations.find((i) => i.provider === p) ?? null;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('commerce.modules.title')}</CardTitle>
          <CardDescription>{t('commerce.modules.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {MODULE_GROUPS.map((g) => (
            <section key={g.id} className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t(`commerce.modules.groups.${g.id}`)}</h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {g.modules.map((m) => {
                  const on = moduleVisible(m, data.modules, data.in_use);
                  const id = `module-switch-${m}`;
                  return (
                    <li key={m} className="flex items-start gap-3 rounded-lg border border-border p-3">
                      <div className="min-w-0 flex-1">
                        <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium text-foreground">
                          {t(`commerce.modules.names.${m}`)}
                          {data.in_use[m] && <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">{t('commerce.modules.inUse')}</span>}
                        </label>
                        <p className="mt-0.5 text-xs text-muted-foreground">{t(`commerce.modules.descs.${m}`)}</p>
                      </div>
                      <Switch id={id} checked={on} disabled={saving === m} onCheckedChange={(v) => toggle(m, !!v)} />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </CardContent>
      </Card>

      {visible.map((m) => (
        <div key={m} id={`module-${m}`} className="scroll-mt-24">
          {m === 'google_calendar' ? (
            <GoogleCalendarCard />
          ) : m === 'calendly' ? (
            <CalendlyCard />
          ) : m === 'api_keys' ? (
            <ApiKeysCard />
          ) : m === 'webhooks' ? (
            <WebhooksCard />
          ) : (
            <ProviderCard key={`${m}:${integration(m) ? 'on' : 'off'}`} provider={m as BusinessProvider} integration={integration(m)} onChanged={load} />
          )}
        </div>
      ))}
    </div>
  );
}
