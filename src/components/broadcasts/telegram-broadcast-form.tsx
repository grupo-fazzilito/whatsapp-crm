'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, ImagePlus, Info, Loader2, Send, X } from 'lucide-react';
import { useT } from '@/i18n/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PageHeader } from '@/components/business/shared';
import { uploadFile } from '@/lib/storage/client';
import { TG_CAPTION_MAX, TG_TEXT_MAX, telegramMessageIssues, type TelegramBroadcastMessage } from '@/lib/broadcasts/telegram-model';
import type { TelegramBot } from '@/lib/broadcasts/telegram';
import { NoTagsHint } from '@/components/tags/no-tags-hint';
import { OriginFilterPicker } from './origin-filter-picker';
import type { OriginFilter } from '@/lib/broadcasts/audience-model';

interface Tag {
  id: string;
  name: string;
  color: string;
}

interface Count {
  ready: number;
  blocked: number;
  too_soon: number;
}

function localInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Difusiones → new Telegram broadcast: free text (+ image) from the bot to everyone who wrote to it. */
export function TelegramBroadcastForm() {
  const t = useT();
  const router = useRouter();
  const [bots, setBots] = useState<TelegramBot[] | null>(null);
  const [botId, setBotId] = useState('');
  const [tags, setTags] = useState<Tag[]>([]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState<TelegramBroadcastMessage>({ text: '', image_url: '' });
  const [mode, setMode] = useState<'all' | 'tags' | 'origin'>('all');
  const byTags = mode === 'tags';
  const [origin, setOrigin] = useState<OriginFilter>({ source: 'ad', id: null, touch: 'first' });
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [count, setCount] = useState<Count | null>(null);
  const [when, setWhen] = useState<'now' | 'schedule'>('now');
  const [at, setAt] = useState(() => localInput(new Date(Date.now() + 3_600_000)));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void fetch('/api/broadcasts/telegram', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { bots: [] }))
      .then((b: { bots?: TelegramBot[] }) => {
        const list = b.bots ?? [];
        setBots(list);
        setBotId((list.find((x) => !x.paused) ?? list[0])?.id ?? '');
      });
    void fetch('/api/broadcasts/setup?include=tags', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { tags: [] }))
      .then((b: { tags?: Tag[] }) => setTags(b.tags ?? []));
  }, []);

  const bot = bots?.find((b) => b.id === botId) ?? null;
  const originPayload = mode === 'origin' ? origin : null;
  const audienceKey = `${botId}|${byTags ? tagIds.join(',') : ''}|${JSON.stringify(originPayload)}`;
  // Nobody to count yet (no bot, or no tag picked): shown as zero without asking.
  const noAudience = !botId || (byTags && !tagIds.length);
  useEffect(() => {
    if (noAudience) return;
    const id = setTimeout(() => {
      void fetch('/api/broadcasts/telegram/audience', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel_id: botId, tag_ids: byTags ? tagIds : [], origin: originPayload }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then(setCount);
    }, 250);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- audienceKey covers the bot, tags and the origin filter
  }, [noAudience, audienceKey]);

  const shown: Count | null = noAudience ? { ready: 0, blocked: 0, too_soon: 0 } : count;
  const issues = useMemo(() => telegramMessageIssues(message), [message]);
  const max = message.image_url ? TG_CAPTION_MAX : TG_TEXT_MAX;

  const upload = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f || !f.type.startsWith('image/')) return;
    setUploading(true);
    try {
      const out = await uploadFile('social', f, { folder: 'telegram' });
      setMessage((m) => ({ ...m, image_url: out.url }));
    } catch {
      toast.error(t('posts.errors.upload'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async () => {
    setSaving(true);
    const res = await fetch('/api/broadcasts/telegram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel_id: botId,
        name,
        message,
        tag_ids: byTags ? tagIds : [],
        origin: originPayload,
        scheduled_at: when === 'schedule' ? new Date(at).toISOString() : null,
      }),
    }).catch(() => null);
    const body = await res?.json().catch(() => ({}));
    setSaving(false);
    if (!res?.ok) {
      const code = body?.error as string | undefined;
      if (code === 'broadcast_limit') {
        toast.error(t('bc.limit.blockedMessenger', { remaining: body.remaining ?? 0, limit: body.limit ?? '' }));
        return;
      }
      toast.error(code && ['empty', 'not_found', 'paused'].includes(code) ? t(`bc.tg.form.errors.${code}`) : t('bc.tg.form.errors.generic'));
      return;
    }
    toast.success(t('bc.tg.form.sent', { n: body.recipients }));
    router.push('/broadcasts');
  };

  const ready = !!bot && !bot.paused && !!name.trim() && !issues.length && (shown?.ready ?? 0) > 0;

  return (
    <div className="space-y-6">
      <Link href="/broadcasts" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> {t('bc.tg.form.back')}
      </Link>
      <PageHeader title={t('bc.tg.form.title')} description={t('bc.tg.panelText')} />
      {bots && !bots.length && <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">{t('bc.tg.form.errors.not_found')}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-5">
          {bots && bots.length > 1 && (
            <div className="space-y-1">
              <Label htmlFor="tgb-bot">{t('bc.tg.form.bot')}</Label>
              <select
                id="tgb-bot"
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm sm:w-72 dark:bg-input/30"
                value={botId}
                onChange={(e) => setBotId(e.target.value)}
              >
                {bots.map((b) => {
                  const label = b.handle ? `${b.name} (${b.handle})` : b.name;
                  return (
                    <option key={b.id} value={b.id}>
                      {b.paused ? t('bc.tg.form.pausedOption', { name: label }) : label}
                    </option>
                  );
                })}
              </select>
            </div>
          )}
          {bot?.paused && <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">{t('bc.tg.form.paused')}</p>}

          <div className="space-y-1">
            <Label htmlFor="tgb-name">{t('bc.tg.form.name')}</Label>
            <Input id="tgb-name" maxLength={120} placeholder={t('bc.tg.form.namePlaceholder')} value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <fieldset className="space-y-3 rounded-xl border border-border bg-card p-4">
            <legend className="px-1 text-sm font-semibold">{t('bc.tg.form.message')}</legend>
            <div className="space-y-1">
              <p className="text-sm font-medium">{t('bc.tg.form.image')}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
                  {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
                  {uploading ? t('bc.tg.form.uploading') : t('bc.tg.form.upload')}
                </Button>
                {message.image_url && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => setMessage((m) => ({ ...m, image_url: '' }))}>
                    <X className="size-4" aria-hidden /> {t('bc.tg.form.removeImage')}
                  </Button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void upload(e.target.files)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tgb-text">{t('bc.tg.form.text')}</Label>
              <Textarea id="tgb-text" rows={6} maxLength={TG_TEXT_MAX} value={message.text} onChange={(e) => setMessage((m) => ({ ...m, text: e.target.value }))} aria-describedby="tgb-text-hint" />
              <p id="tgb-text-hint" className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                <span>{t('bc.tg.form.textHint')}</span>
                <span className={message.text.length > max ? 'text-amber-700 dark:text-amber-300' : ''}>{t('bc.tg.form.chars', { n: message.text.length, max })}</span>
              </p>
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">{t('bc.tg.form.audience')}</legend>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="radio" name="tgb-aud" className="size-4 accent-[var(--primary)]" checked={mode === 'all'} onChange={() => setMode('all')} /> {t('bc.tg.form.all')}
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="tgb-aud" className="size-4 accent-[var(--primary)]" checked={byTags} onChange={() => setMode('tags')} /> {t('bc.tg.form.byTags')}
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="tgb-aud" className="size-4 accent-[var(--primary)]" checked={mode === 'origin'} onChange={() => setMode('origin')} /> {t('bc.origin.byOrigin')}
              </label>
            </div>
            {byTags &&
              (tags.length ? (
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <label key={tag.id} className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm ${tagIds.includes(tag.id) ? 'border-primary bg-primary/10' : 'border-border'}`}>
                      <input type="checkbox" className="size-3.5" checked={tagIds.includes(tag.id)} onChange={() => setTagIds((ids) => (ids.includes(tag.id) ? ids.filter((x) => x !== tag.id) : [...ids, tag.id]))} />
                      <span className="size-2 rounded-full" style={{ background: tag.color }} aria-hidden />
                      {tag.name}
                    </label>
                  ))}
                </div>
              ) : (
                <NoTagsHint />
              ))}
            {mode === 'origin' && <OriginFilterPicker value={origin} onChange={setOrigin} />}
            {shown && (
              <p className="text-sm" aria-live="polite">
                {t('bc.tg.form.count', { n: shown.ready })}
                {shown.blocked > 0 && <span className="block text-xs text-muted-foreground">{t('bc.tg.form.blocked', { n: shown.blocked })}</span>}
                {shown.too_soon > 0 && <span className="block text-xs text-muted-foreground">{t('bc.tg.form.tooSoon', { n: shown.too_soon })}</span>}
              </p>
            )}
            <p className="flex gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>{t('bc.tg.form.businessNote')}</span>
            </p>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">{t('bc.tg.form.when')}</legend>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="radio" name="tgb-when" className="size-4 accent-[var(--primary)]" checked={when === 'now'} onChange={() => setWhen('now')} /> {t('bc.tg.form.now')}
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="tgb-when" className="size-4 accent-[var(--primary)]" checked={when === 'schedule'} onChange={() => setWhen('schedule')} /> {t('bc.tg.form.schedule')}
              </label>
            </div>
            {when === 'schedule' && <Input type="datetime-local" aria-label={t('bc.tg.form.schedule')} className="w-full sm:w-64" min={localInput(new Date())} value={at} onChange={(e) => setAt(e.target.value)} />}
            <p className="text-xs text-muted-foreground">{t('bc.tg.form.pace')}</p>
          </fieldset>

          {message.text.length > 0 && issues.length > 0 && (
            <ul className="space-y-0.5 text-xs text-amber-700 dark:text-amber-300">
              {issues.map((i) => (
                <li key={i}>• {t(`bc.tg.form.issues.${i}`, { max })}</li>
              ))}
            </ul>
          )}
          <Button type="button" disabled={!ready || saving} onClick={() => void submit()}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />} {when === 'schedule' ? t('bc.tg.form.scheduleBtn') : t('bc.tg.form.send')}
          </Button>
        </div>

        <aside aria-label={t('bc.tg.form.preview')} className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('bc.tg.form.preview')}</p>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            {message.image_url && (
              // eslint-disable-next-line @next/next/no-img-element -- uploaded image
              <img src={message.image_url} alt="" className="max-h-64 w-full object-cover" />
            )}
            <p className="whitespace-pre-wrap break-words p-3 text-sm">{message.text || '—'}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
