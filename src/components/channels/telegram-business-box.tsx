'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Briefcase, Loader2, RefreshCw, TriangleAlert } from 'lucide-react';
import { useT } from '@/i18n/client';
import { Button, buttonVariants } from '@/components/ui/button';
import { apiJson, type ChannelDTO } from './channel-types';

/** Telegram bot card: how to answer the owner's personal account with this bot (Telegram Business). */
export function TelegramBusinessBox({ channel, isAdmin, unlimited }: { channel: ChannelDTO; isAdmin: boolean; unlimited?: boolean }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const bot = channel.display_handle ?? '@bot';
  // The free plan blocked the owner's personal account (recorded by the Telegram webhook).
  const blocked = unlimited ? null : (channel.settings?.business_blocked as { owner_name?: string | null; username?: string | null } | undefined);
  const who = blocked ? (blocked.username ? `@${blocked.username}` : (blocked.owner_name ?? '')) : '';

  const resync = async () => {
    setBusy(true);
    try {
      await apiJson(`/api/channels/${channel.id}`, { method: 'PATCH', body: JSON.stringify({ resync_webhook: true }) });
      toast.success(t('channels.telegram.business.resynced'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {blocked && (
        <div role="status" className="flex flex-col gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
          <p className="flex items-start gap-1.5">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {who ? t('channels.telegram.business.blockedNamed', { who }) : t('channels.telegram.business.blocked')}
          </p>
          {isAdmin && (
            <Link href="/settings?tab=invoicing&plan=1" className={`${buttonVariants({ variant: 'outline', size: 'sm' })} self-start`}>
              {t('channels.plan.subscribe')}
            </Link>
          )}
        </div>
      )}
      <details className="group rounded-md border border-border bg-muted/30 p-3 text-xs">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-foreground">
          <Briefcase className="size-3.5" aria-hidden />
          {t('channels.telegram.business.title')}
        </summary>
        <div className="mt-2 grid gap-2 text-muted-foreground">
          <p>{t('channels.telegram.business.intro')}</p>
          <ol className="list-decimal space-y-1 pl-4">
            <li>{t('channels.telegram.business.step1', { bot })}</li>
            <li>{t('channels.telegram.business.step2', { bot })}</li>
            <li>{t('channels.telegram.business.step3')}</li>
          </ol>
          <p>{t('channels.telegram.business.note')}</p>
          {isAdmin && (
            <Button type="button" variant="outline" size="sm" className="justify-self-start" disabled={busy} onClick={() => void resync()}>
              {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />}
              {t('channels.telegram.business.resync')}
            </Button>
          )}
        </div>
      </details>
    </>
  );
}
