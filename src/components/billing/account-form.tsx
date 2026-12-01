'use client';

import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DOC_TYPES } from '@/lib/billing/account';

// The payer's billing details (document, name, address…), shared by Billing
// and the subscribe dialog.

export interface BillingAccount {
  doc_type: number | null;
  doc_number: string | null;
  legal_name: string | null;
  email: string | null;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
}

export const accountComplete = (a: BillingAccount | null) => !!(a?.doc_type && a.doc_number && a.legal_name && a.email && a.address && a.city && a.phone);

/** Translated message for an API error code. */
export function useBillingError() {
  const { t } = useI18n();
  return useCallback(
    (code: string | undefined, min?: string) => {
      const key = `billing.errors.${code ?? 'generic'}`;
      const s = t(key, { min: min ?? '' });
      return s === key ? t('billing.errors.generic') : s;
    },
    [t],
  );
}

/** Document, legal name, email, address and phone Culqi asks for (the receipt goes to them). */
export function AccountForm({
  initial,
  onSaved,
  submitLabel,
  idPrefix = 'billing',
}: {
  initial: BillingAccount | null;
  onSaved: (account: BillingAccount) => void;
  submitLabel?: string;
  /** Unique ids when the form is on the page twice (settings + the subscribe dialog). */
  idPrefix?: string;
}) {
  const { t } = useI18n();
  const errorText = useBillingError();
  const [account, setAccount] = useState({
    doc_type: String(initial?.doc_type ?? 1),
    doc_number: initial?.doc_number ?? '',
    legal_name: initial?.legal_name ?? '',
    email: initial?.email ?? '',
    address: initial?.address ?? '',
    city: initial?.city ?? '',
    phone: initial?.phone ?? '',
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const res = await fetch('/api/billing/account', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...account, doc_type: Number(account.doc_type) }),
    });
    setSaving(false);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(errorText(body.error));
      return;
    }
    toast.success(t('billing.account.saved'));
    onSaved(body.account as BillingAccount);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-doc-type`}>{t('billing.account.docType')}</Label>
          <Select value={account.doc_type} onValueChange={(v) => setAccount((a) => ({ ...a, doc_type: v ?? '1' }))}>
            <SelectTrigger id={`${idPrefix}-doc-type`} className="w-full">
              <SelectValue>{DOC_TYPES[Number(account.doc_type) as keyof typeof DOC_TYPES]?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(DOC_TYPES).map(([id, d]) => (
                <SelectItem key={id} value={id}>
                  {d.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-2 space-y-1.5">
          <Label htmlFor={`${idPrefix}-doc-number`}>{t('billing.account.docNumber')}</Label>
          <Input id={`${idPrefix}-doc-number`} value={account.doc_number} onChange={(e) => setAccount((a) => ({ ...a, doc_number: e.target.value.trim() }))} maxLength={20} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-name`}>{t('billing.account.legalName')}</Label>
        <Input id={`${idPrefix}-name`} value={account.legal_name} onChange={(e) => setAccount((a) => ({ ...a, legal_name: e.target.value }))} maxLength={200} autoComplete="organization" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-email`}>{t('billing.account.email')}</Label>
        <Input id={`${idPrefix}-email`} type="email" value={account.email} onChange={(e) => setAccount((a) => ({ ...a, email: e.target.value }))} maxLength={60} autoComplete="email" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-address`}>{t('billing.account.address')}</Label>
        <Input id={`${idPrefix}-address`} value={account.address} onChange={(e) => setAccount((a) => ({ ...a, address: e.target.value }))} maxLength={100} autoComplete="street-address" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-city`}>{t('billing.account.city')}</Label>
          <Input id={`${idPrefix}-city`} value={account.city} onChange={(e) => setAccount((a) => ({ ...a, city: e.target.value }))} maxLength={30} autoComplete="address-level2" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-phone`}>{t('billing.account.phone')}</Label>
          <Input id={`${idPrefix}-phone`} type="tel" inputMode="tel" value={account.phone} onChange={(e) => setAccount((a) => ({ ...a, phone: e.target.value }))} maxLength={20} autoComplete="tel" />
        </div>
      </div>
      <Button variant={submitLabel ? 'default' : 'outline'} onClick={save} disabled={saving}>
        {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {submitLabel ?? t('billing.account.save')}
      </Button>
    </div>
  );
}
