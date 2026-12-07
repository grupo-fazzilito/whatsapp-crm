'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useT } from '@/i18n/client';
import { useWorkspace } from '@/hooks/use-workspace';
import type { TelegramBot } from '@/lib/broadcasts/telegram';

/** Difusiones → Telegram: shown when the business has a Telegram bot; leads to the new broadcast form. */
export function TelegramPanel() {
  const t = useT();
  const { can } = useWorkspace();
  const [bots, setBots] = useState<TelegramBot[] | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/broadcasts/telegram', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { bots?: TelegramBot[] } | null) => alive && setBots(b?.bots ?? []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!bots?.length) return null;
  const allPaused = bots.every((b) => b.paused);

  return (
    <section className="rounded-xl border border-border bg-card p-4 text-card-foreground" aria-labelledby="tg-bc-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id="tg-bc-title" className="text-sm font-semibold">{t('bc.tg.panelTitle')}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{t('bc.tg.panelText')}</p>
          {allPaused && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{t('bc.tg.form.paused')}</p>}
        </div>
        {can('admin') && !allPaused && (
          <Link href="/broadcasts/telegram/new" className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg bg-primary px-2.5 text-[0.8rem] font-medium text-primary-foreground hover:bg-primary/90">
            <Plus className="size-3.5" aria-hidden /> {t('bc.tg.new')}
          </Link>
        )}
      </div>
    </section>
  );
}
