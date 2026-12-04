'use client';

import { useEffect, useState } from 'react';
import { CalendarCheck, Check, MessageCircle } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { useAuth } from '@/hooks/use-auth';
import { useWorkspace } from '@/hooks/use-workspace';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { setupHelpWhatsAppUrl } from '@/lib/support/setup-offer';
import { useInCheckout } from '@/lib/billing/checkout-mode';

/** Support WhatsApp number and assisted-setup price, set in the admin panel (null when unset). */
async function supportConfig(): Promise<{ whatsapp: string | null; setupPrice: number | null }> {
  const res = await fetch('/api/support/config', { cache: 'no-store' }).catch(() => null);
  const cfg = (res?.ok ? await res.json() : null) as { whatsapp?: string | null; setupPrice?: number | null } | null;
  return { whatsapp: cfg?.whatsapp || null, setupPrice: typeof cfg?.setupPrice === 'number' ? cfg.setupPrice : null };
}
const supportWhatsApp = async () => (await supportConfig()).whatsapp;

const soles = (n: number) => n.toLocaleString('es-PE', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

function useSetupMessage() {
  const { t } = useI18n();
  const { workspace } = useWorkspace();
  return t('setupHelp.message', { business: workspace?.name ?? '' });
}

/**
 * One-time offer of assisted setup over Google Meet (price edited in
 * Superadmin → Facturación; hidden when 0), shown to owners
 * and admins once the guided tour is done. The only action is opening a
 * WhatsApp chat with the platform team; nothing is filled in here.
 */
export function SetupHelpOffer() {
  const { t } = useI18n();
  const { profile, refreshProfile, impersonating } = useAuth();
  const { role } = useWorkspace();
  const message = useSetupMessage();
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [open, setOpen] = useState(false);

  const paying = useInCheckout();
  const eligible = !paying && !impersonating && !!profile && !!profile.tour_completed_at && !profile.setup_offer_seen_at && (role === 'owner' || role === 'admin');

  useEffect(() => {
    if (!eligible) return;
    let alive = true;
    const timer = setTimeout(async () => {
      const cfg = await supportConfig();
      if (!alive || !cfg.whatsapp) return;
      setWhatsapp(cfg.whatsapp);
      setPrice(cfg.setupPrice);
      setOpen(true);
    }, 1200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [eligible]);

  const answer = async () => {
    setOpen(false);
    await fetch('/api/me/setup-offer', { method: 'POST' }).catch(() => {});
    void refreshProfile();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) void answer(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarCheck className="size-5 text-primary" aria-hidden /> {t('setupHelp.title')}
          </DialogTitle>
          <DialogDescription>{t('setupHelp.body')}</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm">
          {(['i1', 'i2', 'i3'] as const).map((k) => (
            <li key={k} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {t(`setupHelp.${k}`)}
            </li>
          ))}
        </ul>
        {price !== null && (
          <p className="text-sm">
            <span className="text-2xl font-bold">S/ {soles(price)}</span> <span className="text-muted-foreground">{t('setupHelp.once')}</span>
          </p>
        )}
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="ghost" onClick={() => void answer()}>{t('setupHelp.dismiss')}</Button>
          <a
            href={whatsapp ? setupHelpWhatsAppUrl(whatsapp, message) : '#'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void answer()}
            className={buttonVariants()}
          >
            <MessageCircle className="size-4" aria-hidden /> {t('setupHelp.cta')}
          </a>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** "?" menu entry: the WhatsApp link for assisted setup, or null while unset. */
export function useSetupHelpUrl(): string | null {
  const message = useSetupMessage();
  const [number, setNumber] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void supportWhatsApp().then((n) => alive && setNumber(n));
    return () => {
      alive = false;
    };
  }, []);
  return number ? setupHelpWhatsAppUrl(number, message) : null;
}
