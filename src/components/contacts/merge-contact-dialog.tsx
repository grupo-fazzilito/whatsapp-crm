'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, GitMerge, Loader2, Search } from 'lucide-react';
import { apiJson } from '@/lib/crm/api-client';
import { useT } from '@/i18n/client';
import { MERGE_FIELDS, defaultPick, type MergeField, type MergePick, type MergePreview } from '@/lib/crm/merge-shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface Found {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
}

interface MergeContactDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The contact that stays. */
  target: { id: string; name: string | null } | null;
  onMerged: () => void;
}

/** One value of one contact; picked = it is the one that stays. */
function Cell({ value, picked, onPick, isAvatar, empty }: { value: string | null | undefined; picked: boolean; onPick: () => void; isAvatar?: boolean; empty: string }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={picked}
      className={`min-w-0 rounded-md border px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
        picked ? 'border-primary bg-primary/10 text-white' : 'border-slate-700 text-slate-400 hover:border-slate-500'
      }`}
    >
      {isAvatar && value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="size-8 rounded-full object-cover" />
      ) : (
        <span className="block truncate">{value || empty}</span>
      )}
    </button>
  );
}

/** «Unir con otro contacto»: pick the duplicate, choose what stays, confirm. */
export function MergeContactDialog({ open, onOpenChange, target, onMerged }: MergeContactDialogProps) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Found[]>([]);
  const [searching, setSearching] = useState(false);
  const [preview, setPreview] = useState<MergePreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [fields, setFields] = useState<Partial<Record<MergeField, MergePick>>>({});
  const [customs, setCustoms] = useState<Record<string, MergePick>>({});
  const [merging, setMerging] = useState(false);

  // Fresh state every time the dialog opens.
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuery('');
    setResults([]);
    setPreview(null);
  }, [open]);

  useEffect(() => {
    if (!open || !target || preview) return;
    const q = query.trim();
    const timer = setTimeout(async () => {
      setSearching(true);
      const res = await apiJson<{ contacts: Found[] }>(`/api/crm/contacts/search?q=${encodeURIComponent(q)}&limit=20`).catch(() => null);
      setResults((res?.contacts ?? []).filter((c) => c.id !== target.id));
      setSearching(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [open, query, target, preview]);

  async function choose(sourceId: string) {
    if (!target) return;
    setLoadingPreview(true);
    try {
      const res = await apiJson<{ preview: MergePreview }>(`/api/crm/contacts/${target.id}/merge?source=${sourceId}`);
      const p = res.preview;
      setFields(Object.fromEntries(MERGE_FIELDS.map((f) => [f, defaultPick(p.target[f], p.source[f])])));
      setCustoms(Object.fromEntries(p.custom_conflicts.map((c) => [c.id, 'target' as MergePick])));
      setPreview(p);
    } catch {
      toast.error(t('crm.contactMerge.error'));
    }
    setLoadingPreview(false);
  }

  async function confirm() {
    if (!target || !preview) return;
    setMerging(true);
    try {
      await apiJson(`/api/crm/contacts/${target.id}/merge`, {
        method: 'POST',
        body: { source_id: preview.source.id, fields, custom_values: customs },
      });
      toast.success(t('crm.contactMerge.success'));
      onOpenChange(false);
      onMerged();
    } catch {
      toast.error(t('crm.contactMerge.error'));
    }
    setMerging(false);
  }

  const label = (c: { name: string | null; phone: string | null; email?: string | null }) => c.name || c.phone || c.email || '—';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-900 border-slate-700 text-slate-200 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            <GitMerge className="size-4 text-primary" />
            {t('crm.contactMerge.title')}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            {t('crm.contactMerge.description', { name: target?.name || '—' })}
          </DialogDescription>
        </DialogHeader>

        {!preview ? (
          <div className="space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-500" />
              <Input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('crm.contactMerge.searchPlaceholder')}
                aria-label={t('crm.contactMerge.searchPlaceholder')}
                className="bg-slate-800 border-slate-700 text-white h-8 text-sm pl-8"
              />
            </div>
            <div className="max-h-72 overflow-y-auto space-y-1">
              {searching || loadingPreview ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="size-5 animate-spin text-slate-500" />
                </div>
              ) : results.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">{t('crm.contactMerge.noResults')}</p>
              ) : (
                results.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => choose(c.id)}
                    className="w-full rounded-md px-3 py-2 text-left hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="block text-sm text-white truncate">{label(c)}</span>
                    <span className="block text-xs text-slate-400 truncate">{[c.phone, c.email].filter(Boolean).join(' · ')}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-slate-400">{t('crm.contactMerge.pick')}</p>
            <div className="grid grid-cols-[6rem_1fr_1fr] gap-2 items-center">
              <span />
              <span className="text-xs font-medium text-primary">{t('crm.contactMerge.keep')}</span>
              <span className="text-xs font-medium text-slate-400">{t('crm.contactMerge.mergedInto')}</span>
              {MERGE_FIELDS.map((f) => (
                <div key={f} className="contents">
                  <span className="text-xs text-slate-400">{t(`crm.contactMerge.field.${f}`)}</span>
                  <Cell empty={t('crm.contactMerge.empty')} value={preview.target[f]} picked={fields[f] === 'target'} onPick={() => setFields((p) => ({ ...p, [f]: 'target' }))} isAvatar={f === 'avatar_url'} />
                  <Cell empty={t('crm.contactMerge.empty')} value={preview.source[f]} picked={fields[f] === 'source'} onPick={() => setFields((p) => ({ ...p, [f]: 'source' }))} isAvatar={f === 'avatar_url'} />
                </div>
              ))}
              <span className="text-xs text-slate-400">{t('crm.contactMerge.accounts')}</span>
              {[preview.target, preview.source].map((s) => (
                <span key={s.id} className="text-xs text-slate-300 truncate">
                  {s.identities.map((i) => `${i.channel_type} ${i.handle || i.external_id}`).join(', ') || t('crm.contactMerge.empty')}
                </span>
              ))}
            </div>

            {preview.custom_conflicts.length > 0 && (
              <div className="space-y-2 border-t border-slate-700/50 pt-3">
                <p className="text-xs text-slate-400">{t('crm.contactMerge.customFields')}</p>
                <div className="grid grid-cols-[6rem_1fr_1fr] gap-2 items-center">
                  {preview.custom_conflicts.map((c) => (
                    <div key={c.id} className="contents">
                      <span className="text-xs text-slate-400 truncate">{c.name}</span>
                      <Cell empty={t('crm.contactMerge.empty')} value={preview.target.custom_values[c.id]} picked={customs[c.id] === 'target'} onPick={() => setCustoms((p) => ({ ...p, [c.id]: 'target' }))} />
                      <Cell empty={t('crm.contactMerge.empty')} value={preview.source.custom_values[c.id]} picked={customs[c.id] === 'source'} onPick={() => setCustoms((p) => ({ ...p, [c.id]: 'source' }))} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-slate-300 rounded-md bg-slate-800/60 p-2">
              {t('crm.contactMerge.summary', {
                name: label(preview.source),
                chats: preview.source.conversations,
                tags: preview.source.tag_ids.filter((id) => !preview.target.tag_ids.includes(id)).length,
                accounts: preview.source.identities.length,
              })}
            </p>
          </div>
        )}

        <DialogFooter className="bg-slate-900 border-slate-700">
          {preview ? (
            <>
              <Button variant="outline" onClick={() => setPreview(null)} className="border-slate-700 text-slate-300 hover:bg-slate-800">
                <ArrowLeft className="size-3.5" />
                {t('crm.contactMerge.back')}
              </Button>
              <Button onClick={confirm} disabled={merging} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                {merging ? <Loader2 className="size-3.5 animate-spin" /> : <GitMerge className="size-3.5" />}
                {t('crm.contactMerge.confirm')}
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => onOpenChange(false)} className="border-slate-700 text-slate-300 hover:bg-slate-800">
              {t('crm.contactMerge.cancel')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
