'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Cookie } from 'lucide-react';
import { useI18n, useLocalePath } from '@/i18n/client';
import { CONSENT_EVENT, OPEN_SETTINGS_EVENT, clearAnalyticsCookies, readConsent, writeConsent, type Consent } from './consent';
import { loadClarity, loadGa } from './loaders';

/**
 * The cookie notice of the public site and the sign-up pages. GA4 and
 * Microsoft Clarity load only after «Aceptar»; «Rechazar» (or no answer)
 * loads nothing. «Preferencias de cookies» in the footer reopens it.
 */
export function CookieConsent({ gaId, clarityId }: { gaId: string | null; clarityId: string | null }) {
  const { t } = useI18n();
  const lp = useLocalePath();
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    if (gaId) loadGa(window as never, document as never, gaId, true);
    if (clarityId) loadClarity(window as never, document as never, clarityId);
  }, [gaId, clarityId]);

  useEffect(() => {
    const answer = readConsent(window.localStorage);
    if (answer === 'granted') load();
    // Asked only once per version; the answer is read after hydration (no flash on the server render).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    else if (answer === null) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, reopen);
  }, [load]);

  const choose = (consent: Consent) => {
    const before = readConsent(window.localStorage);
    writeConsent(window.localStorage, consent);
    setOpen(false);
    window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: consent }));
    if (consent === 'granted') return load();
    clearAnalyticsCookies(document, window.location.hostname);
    // Accepted before: its scripts are running, so a reload stops them.
    if (before === 'granted') window.location.reload();
  };

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-body"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-2xl rounded-2xl border border-[var(--m-border-primary)] bg-[var(--m-bg-glass)] p-4 shadow-2xl backdrop-blur-md sm:p-5"
    >
      <div className="flex items-start gap-3">
        <Cookie className="mt-0.5 size-5 shrink-0 text-emerald-400" aria-hidden />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p id="cookie-consent-title" className="text-sm font-bold text-[var(--m-text-heading)]">{t('mktShell.cookies.title')}</p>
            <p id="cookie-consent-body" className="mt-1 text-xs leading-relaxed text-[var(--m-text-secondary)]">
              {t('mktShell.cookies.body')}{' '}
              <Link href={`${lp('/privacy-policy')}#cookies`} className="font-semibold text-emerald-400 hover:underline">
                {t('mktShell.cookies.more')}
              </Link>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => choose('granted')}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              {t('mktShell.cookies.accept')}
            </button>
            <button
              type="button"
              onClick={() => choose('denied')}
              className="rounded-lg border border-[var(--m-border-primary)] px-4 py-2 text-xs font-bold text-[var(--m-text-heading)] hover:border-emerald-500/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              {t('mktShell.cookies.reject')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Footer link: reopens the notice to change the answer. */
export function CookieSettingsButton({ className, label }: { className?: string; label: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT))}>
      {label}
    </button>
  );
}
