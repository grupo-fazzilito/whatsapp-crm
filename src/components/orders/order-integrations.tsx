'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ExternalLink, FileText, Loader2, RefreshCw, Send } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface Invoice {
  id: string;
  doc_type: 'boleta' | 'factura';
  serie: string;
  numero: number;
  status: 'accepted' | 'pending' | 'rejected';
  sunat_description: string | null;
  pdf_url: string | null;
  sent_to_customer_at: string | null;
}

interface Info {
  invoices: Invoice[];
  nubefact: boolean;
  odoo: boolean;
  odoo_order_id: string | null;
  external_url: string | null;
  external_source: string | null;
  customer_name: string | null;
  customer_document: string | null;
  customer_email: string | null;
  address: string | null;
}

const STATUS_CLS = {
  accepted: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  pending: 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  rejected: 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300',
} as const;

async function call<T>(url: string, body?: unknown): Promise<{ ok: boolean; data: T }> {
  const res = await fetch(url, { method: body === undefined ? 'GET' : 'POST', headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
  return { ok: res.ok, data: (await res.json().catch(() => ({}))) as T };
}

/** Order detail: e-invoice (Nubefact), send to Odoo, link to the store order. Hidden when none applies. */
export function OrderIntegrations({ orderId }: { orderId: string }) {
  const { t } = useI18n();
  const [info, setInfo] = useState<Info | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await call<Info>(`/api/orders/${orderId}/invoices`);
    if (r.ok) setInfo(r.data);
  }, [orderId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  if (!info || (!info.nubefact && !info.odoo && !info.external_url && info.invoices.length === 0)) return null;

  const sentToast = (sent: string) => {
    if (sent === 'sent') toast.success(t('commerce.order.sent'));
    else if (sent === 'window_closed') toast.warning(t('commerce.order.windowClosed'));
    else if (sent === 'no_conversation') toast.info(t('commerce.order.noConversation'));
    else if (sent === 'failed') toast.error(t('commerce.order.sendFailed'));
  };

  async function invoiceAction(inv: Invoice, action: 'send' | 'refresh') {
    setBusy(`${action}:${inv.id}`);
    const r = await call<{ sent?: string; message?: string }>(`/api/orders/${orderId}/invoices/${inv.id}`, { action });
    setBusy(null);
    if (!r.ok) return toast.error(t('commerce.order.error', { message: r.data.message ?? '' }));
    if (action === 'send' && r.data.sent) sentToast(r.data.sent);
    await load();
  }

  async function toOdoo() {
    setBusy('odoo');
    const r = await call<{ url?: string; name?: string; message?: string; error?: string }>(`/api/orders/${orderId}/odoo`, {});
    setBusy(null);
    if (!r.ok) return toast.error(t('commerce.order.error', { message: r.data.message ?? r.data.error ?? '' }));
    toast.success(`${t('commerce.order.odooSent')}${r.data.name ? ` (${r.data.name})` : ''}`);
    await load();
  }

  return (
    <section className="grid gap-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('commerce.order.title')}</h3>

      {info.invoices.map((inv) => (
        <div key={inv.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-2.5 text-sm">
          <FileText className="size-4 text-muted-foreground" aria-hidden />
          <span className="font-medium text-foreground">
            {t(`commerce.order.${inv.doc_type}`)} {inv.serie}-{inv.numero}
          </span>
          <span className={cn('rounded-full border px-2 py-0.5 text-[11px]', STATUS_CLS[inv.status])} title={inv.sunat_description ?? undefined}>
            {t(`commerce.order.status.${inv.status}`)}
          </span>
          <span className="ml-auto flex flex-wrap gap-1">
            {inv.pdf_url && (
              <a href={inv.pdf_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-primary hover:bg-muted">
                <ExternalLink className="size-3.5" aria-hidden /> {t('commerce.order.pdf')}
              </a>
            )}
            <Button variant="ghost" size="sm" onClick={() => invoiceAction(inv, 'send')} disabled={!!busy}>
              {busy === `send:${inv.id}` ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />} {t('commerce.order.resend')}
            </Button>
            {inv.status !== 'accepted' && (
              <Button variant="ghost" size="sm" onClick={() => invoiceAction(inv, 'refresh')} disabled={!!busy}>
                {busy === `refresh:${inv.id}` ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />} {t('commerce.order.refresh')}
              </Button>
            )}
          </span>
        </div>
      ))}

      <div className="flex flex-wrap gap-2">
        {info.nubefact && (
          <Button variant="outline" size="sm" onClick={() => setIssuing(true)}>
            <FileText className="size-4" /> {t('commerce.order.issue')}
          </Button>
        )}
        {info.odoo &&
          (info.odoo_order_id ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">✓ {t('commerce.order.odooSent')}</span>
          ) : (
            <Button variant="outline" size="sm" onClick={toOdoo} disabled={!!busy}>
              {busy === 'odoo' ? <Loader2 className="size-4 animate-spin" /> : null} {t('commerce.order.odoo')}
            </Button>
          ))}
        {info.external_url && (
          <a href={info.external_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
            <ExternalLink className="size-3.5" aria-hidden /> {t('commerce.order.storeOrder')}
          </a>
        )}
      </div>

      {issuing && <IssueDialog orderId={orderId} info={info} onClose={() => setIssuing(false)} onDone={(sent) => { sentToast(sent); void load(); }} />}
    </section>
  );
}

function IssueDialog({ orderId, info, onClose, onDone }: { orderId: string; info: Info; onClose: () => void; onDone: (sent: string) => void }) {
  const { t } = useI18n();
  const doc = (info.customer_document ?? '').replace(/\D/g, '');
  const [docType, setDocType] = useState<'boleta' | 'factura'>(doc.length === 11 ? 'factura' : 'boleta');
  const [custType, setCustType] = useState<string>(doc.length === 11 ? '6' : doc.length === 8 ? '1' : '-');
  const [docNumber, setDocNumber] = useState(doc);
  const [name, setName] = useState(info.customer_name ?? '');
  const [address, setAddress] = useState(info.address ?? '');
  const [email, setEmail] = useState(info.customer_email ?? '');
  const [send, setSend] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  function pickDoc(d: 'boleta' | 'factura') {
    setDocType(d);
    if (d === 'factura') setCustType('6');
  }

  async function submit() {
    setBusy(true);
    setErrors([]);
    const r = await call<{ invoice?: Invoice; sent?: string; error?: string; issues?: string[]; message?: string }>(`/api/orders/${orderId}/invoices`, {
      doc_type: docType,
      customer: { doc_type: custType, doc_number: docNumber, name, address, email },
      send,
    });
    setBusy(false);
    if (!r.ok) {
      if (r.data.issues?.length) return setErrors(r.data.issues.map((i) => t(`commerce.order.issues.${i}`)));
      return setErrors([t('commerce.order.error', { message: r.data.message ?? r.data.error ?? '' })]);
    }
    const inv = r.data.invoice!;
    toast.success(t('commerce.order.issued', { doc: t(`commerce.order.${inv.doc_type}`), serie: inv.serie, numero: inv.numero }));
    onDone(r.data.sent ?? 'skipped');
    onClose();
  }

  const selectCls = 'h-9 w-full rounded-md border border-input bg-background px-3 text-sm';
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('commerce.order.issueTitle')}</DialogTitle>
          <DialogDescription>{t('commerce.nubefact.numbering')}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {(['boleta', 'factura'] as const).map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={docType === d}
                onClick={() => pickDoc(d)}
                className={cn('rounded-lg border px-3 py-2 text-sm font-medium', docType === d ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:bg-muted')}
              >
                {t(`commerce.order.${d}`)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[1fr_1.3fr] gap-2">
            <div className="grid gap-1">
              <Label htmlFor="inv-doctype">{t('commerce.order.docType')}</Label>
              <select id="inv-doctype" className={selectCls} value={custType} onChange={(e) => setCustType(e.target.value)} disabled={docType === 'factura'}>
                {(docType === 'factura' ? ['6'] : ['1', '6', '4', '7', '-']).map((k) => (
                  <option key={k} value={k}>
                    {t(`commerce.order.docTypes.${k}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="inv-docnum">{t('commerce.order.docNumber')}</Label>
              <Input id="inv-docnum" value={docNumber} onChange={(e) => setDocNumber(e.target.value.trim())} disabled={custType === '-'} inputMode="numeric" />
            </div>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="inv-name">{t('commerce.order.name')}</Label>
            <Input id="inv-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          {docType === 'factura' && (
            <div className="grid gap-1">
              <Label htmlFor="inv-address">{t('commerce.order.address')}</Label>
              <Input id="inv-address" value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
          )}
          <div className="grid gap-1">
            <Label htmlFor="inv-email">{t('commerce.order.email')}</Label>
            <Input id="inv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={send} onChange={(e) => setSend(e.target.checked)} className="size-4 accent-primary" />
            {t('commerce.order.send')}
          </label>
          {errors.length > 0 && (
            <ul role="alert" className="list-disc space-y-0.5 rounded-md border border-destructive/30 bg-destructive/10 px-5 py-2 text-sm text-destructive">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {t('commerce.card.cancel')}
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null} {busy ? t('commerce.order.emitting') : t('commerce.order.emit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
