'use client';

/**
 * GA4 recommended event for a new account (mark it as a key event in
 * Google Analytics). No-op where Analytics isn't loaded (dev, the app).
 */
export function trackSignUp(method: 'email' | 'social') {
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  if (typeof w.gtag === 'function') w.gtag('event', 'sign_up', { method });
}
