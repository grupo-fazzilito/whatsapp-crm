'use client';

import { GA_ENABLED, GA_ID } from './ga-id';
import { loadGa } from './loaders';

type Gtag = (...args: unknown[]) => void;

/**
 * The page's gtag, only if the visitor accepted analytics cookies (otherwise
 * nothing is loaded or sent). Inside the app Analytics isn't loaded (no page
 * views there), so it is loaded here on demand, without counting a page view.
 */
function gtag(): Gtag | null {
  if (!GA_ENABLED) return null;
  return loadGa(window as never, document as never, GA_ID, false);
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
