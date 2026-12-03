'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Copy, Loader2, Pencil, Plus, QrCode as QrIcon, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/client';
import { CHANNEL_TYPE_LABELS } from '@/lib/channels/capabilities';
import { formatCount } from '@/lib/reports/format';
import { formatMoney, moneyLocale } from '@/lib/workspace/countries';
import type { CampaignLinkView, LinkChannelOption } from '@/lib/origin/links';
import { LINK_CODE_LENGTH } from '@/lib/origin/model';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ChannelIcon } from '@/components/inbox/channel-badge';
import { LoadingBlock, Notice, selectClass } from '@/components/business/shared';
import { QrCode, downloadQrPng, downloadQrSvg } from '@/components/origin/qr-code';
import { ReportCard } from './data-table';

type Editing = { id: string | null; name: string; channel_id: string; message: string };

/**
 * "Enlaces de campaña": named links per campaign with their QR code, clicks,
 * chats, customers, orders, deals and revenue (all time). Admins, every plan.
 */
export function CampaignLinksSection({ currency, country }: { currency: string; country: string | null }) {
  const { t, locale } = useI18n();
  const [links, setLinks] = useState<CampaignLinkView[] | null>(null);
  const [channels, setChannels] = useState<LinkChannelOption[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saving, setSaving] = useState(false);
  const [qrFor, setQrFor] = useState<CampaignLinkView | null>(null);
  const [deleting, setDeleting] = useState<CampaignLinkView | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/reports/campaign-links', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const json = (await res.json()) as { links: CampaignLinkView[]; channels: LinkChannelOption[] };
      setLinks(json.links);
      setChannels(json.channels);
      setLoadError(false);
    } catch {
      setLoadError(true);
      setLinks((l) => l ?? []);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const numLocale = moneyLocale({ locale, country });
  const n = (v: number) => formatCount(v, numLocale);
  const money = (v: number) => formatMoney(v, currency, numLocale);
  const usable = channels.filter((c) => c.ready);

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch(editing.id ? `/api/reports/campaign-links/${editing.id}` : '/api/reports/campaign-links', {
        method: editing.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editing.name, channel_id: editing.channel_id, message: editing.message }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const code = json?.error as string | undefined;
        toast.error(code === 'name_required' || code === 'channel_required' ? t(`origin.links.errors.${code}`) : t('origin.links.error'));
        return;
      }
      toast.success(editing.id ? t('origin.links.saved') : t('origin.links.created'));
      setEditing(null);
      await load();
    } catch {
      toast.error(t('origin.links.error'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (link: CampaignLinkView) => {
    const res = await fetch(`/api/reports/campaign-links/${link.id}`, { method: 'DELETE' }).catch(() => null);
    if (res?.ok) {
      toast.success(t('origin.links.deleted'));
      await load();
    } else toast.error(t('origin.links.error'));
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('origin.links.copied'));
    } catch {
      toast.error(url);
    }
  };

  if (links === null) return <LoadingBlock />;

  const newButton = (
    <Button type="button" size="sm" disabled={usable.length === 0} onClick={() => setEditing({ id: null, name: '', channel_id: usable[0]?.id ?? '', message: '' })}>
      <Plus className="size-3.5" aria-hidden />
      {t('origin.links.new')}
    </Button>
  );

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t('origin.links.description')}</p>
      {loadError && <Notice className="border-destructive/40 text-destructive">{t('origin.links.loadError')}</Notice>}
      {usable.length === 0 && (
        <Notice className="flex flex-wrap items-center justify-between gap-2">
          <span>{t('origin.links.noChannels')}</span>
          <Link href="/channels" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            {t('origin.links.connectChannel')}
          </Link>
        </Notice>
      )}

      <ReportCard title={t('origin.linksTab')} action={newButton}>
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <caption className="sr-only">{t('origin.linksTab')}</caption>
            <TableHeader>
              <TableRow>
                {(['link', 'channel', 'clicks', 'chats', 'contacts', 'orders', 'deals', 'revenue', 'actions'] as const).map((c) => (
                  <TableHead key={c} scope="col" className={['link', 'channel', 'actions'].includes(c) ? 'whitespace-nowrap' : 'whitespace-nowrap text-right'}>
                    {t(`origin.links.cols.${c}`)}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {links.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-6 text-center text-muted-foreground">
                    {t('origin.links.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                links.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="min-w-[14rem]">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-foreground">{l.name}</span>
                        <span className="font-mono text-xs text-muted-foreground">{l.short_url}</span>
                        {!l.target && (
                          <span className="flex items-center gap-1 text-xs text-amber-500">
                            <AlertTriangle className="size-3" aria-hidden />
                            {t('origin.links.brokenChannel')}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <ChannelIcon type={l.channel_type} size={16} />
                        {l.channel_name ?? CHANNEL_TYPE_LABELS[l.channel_type]}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{n(l.clicks)}</TableCell>
                    <TableCell className="text-right tabular-nums">{n(l.stats.chats)}</TableCell>
                    <TableCell className="text-right tabular-nums">{n(l.stats.contacts)}</TableCell>
                    <TableCell className="text-right tabular-nums">{n(l.stats.orders)}</TableCell>
                    <TableCell className="text-right tabular-nums">{n(l.stats.dealsWon)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">{money(l.stats.revenue + l.stats.dealsValue)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => void copy(l.short_url)} aria-label={`${t('origin.links.copy')}: ${l.name}`} title={t('origin.links.copy')}>
                          <Copy className="size-3.5" aria-hidden />
                        </Button>
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => setQrFor(l)} aria-label={`${t('origin.links.qr')}: ${l.name}`} title={t('origin.links.qr')}>
                          <QrIcon className="size-3.5" aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setEditing({ id: l.id, name: l.name, channel_id: l.channel_id ?? '', message: l.message ?? '' })}
                          aria-label={`${t('origin.links.edit')}: ${l.name}`}
                          title={t('origin.links.edit')}
                        >
                          <Pencil className="size-3.5" aria-hidden />
                        </Button>
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => setDeleting(l)} aria-label={`${t('origin.links.delete')}: ${l.name}`} title={t('origin.links.delete')}>
                          <Trash2 className="size-3.5 text-destructive" aria-hidden />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <p className="text-xs text-muted-foreground">{t('origin.links.statsNote')}</p>
      </ReportCard>

      {/* Create / edit */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing?.id ? t('origin.links.edit') : t('origin.links.new')}</DialogTitle>
            <DialogDescription>{t('origin.links.description')}</DialogDescription>
          </DialogHeader>
          {editing && (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cl-name">{t('origin.links.name')}</Label>
                <Input id="cl-name" required maxLength={80} value={editing.name} placeholder={t('origin.links.namePlaceholder')} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cl-channel">{t('origin.links.channel')}</Label>
                <select id="cl-channel" className={selectClass} value={editing.channel_id} onChange={(e) => setEditing({ ...editing, channel_id: e.target.value })} required>
                  {!channels.some((c) => c.id === editing.channel_id) && <option value="">—</option>}
                  {channels.map((c) => (
                    <option key={c.id} value={c.id} disabled={!c.ready}>
                      {CHANNEL_TYPE_LABELS[c.type]} · {c.name}
                    </option>
                  ))}
                </select>
                {channels.find((c) => c.id === editing.channel_id)?.type !== 'whatsapp' && <p className="text-xs text-muted-foreground">{t('origin.links.igNote')}</p>}
              </div>
              {channels.find((c) => c.id === editing.channel_id)?.type === 'whatsapp' && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="cl-message">{t('origin.links.message')}</Label>
                  <Textarea id="cl-message" rows={3} maxLength={500} value={editing.message} placeholder={t('origin.links.messagePlaceholder')} onChange={(e) => setEditing({ ...editing, message: e.target.value })} aria-describedby="cl-message-hint" />
                  <p id="cl-message-hint" className="text-xs text-muted-foreground">
                    {t('origin.links.messageHint', { code: 'x'.repeat(LINK_CODE_LENGTH) })}
                  </p>
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  {t('origin.links.cancel')}
                </Button>
                <Button type="submit" disabled={saving || !editing.name.trim() || !editing.channel_id}>
                  {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  {t('origin.links.save')}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* QR */}
      <Dialog open={!!qrFor} onOpenChange={(o) => !o && setQrFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{qrFor ? t('origin.links.qrTitle', { name: qrFor.name }) : ''}</DialogTitle>
            <DialogDescription>{t('origin.links.qrHint')}</DialogDescription>
          </DialogHeader>
          {qrFor && (
            <div className="flex flex-col items-center gap-4">
              <div className="rounded-lg bg-white p-2">
                <QrCode value={qrFor.short_url} label={t('origin.links.qrTitle', { name: qrFor.name })} size={240} />
              </div>
              <p className="break-all font-mono text-xs text-muted-foreground">{qrFor.short_url}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" size="sm" onClick={() => downloadQrPng(qrFor.short_url, `qr-${qrFor.code}`)}>
                  {t('origin.links.downloadPng')}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => downloadQrSvg(qrFor.short_url, `qr-${qrFor.code}`)}>
                  {t('origin.links.downloadSvg')}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => void copy(qrFor.short_url)}>
                  <Copy className="size-3.5" aria-hidden />
                  {t('origin.links.copy')}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        isOpen={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('origin.links.delete')}
        description={deleting ? t('origin.links.deleteConfirm', { name: deleting.name }) : ''}
        confirmText={t('origin.links.delete')}
        cancelText={t('origin.links.cancel')}
        variant="destructive"
        onConfirm={async () => {
          if (deleting) await remove(deleting);
          setDeleting(null);
        }}
      />
    </div>
  );
}
