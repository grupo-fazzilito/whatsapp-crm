'use client';

import { GA_ENABLED, GA_ID } from './ga-id';

type Gtag = (...args: unknown[]) => void;
type Win = Window & { gtag?: Gtag; dataLayer?: unknown[] };

/**
 * The page's gtag. Inside the app Analytics isn't loaded (no page views
 * there), so it is loaded here on demand, without counting a page view.
 */
function gtag(): Gtag | null {
  if (!GA_ENABLED) return null;
  const w = window as Win;
  if (typeof w.gtag === 'function') return w.gtag;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function () {
    // gtag.js expects the `arguments` object itself.
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag('js', new Date());
  w.gtag('config', GA_ID, { send_page_view: false });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
  return w.gtag;
}

/** GA4 `sign_up` (mark it as a key event in Google Analytics). */
export function trackSignUp(method: 'email' | 'social') {
  gtag()?.('event', 'sign_up', { method });
}

/** GA4 `purchase`: the paid plan was bought (amount in soles, IGV included). */
export function trackPurchase(p: { value: number; currency: string; item: string }) {
  const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : String(Date.now());
  gtag()?.('event', 'purchase', {
    transaction_id: id,
    value: p.value,
    currency: p.currency,
    items: [{ item_id: p.item, item_name: p.item, price: p.value, quantity: 1 }],
  });
}
