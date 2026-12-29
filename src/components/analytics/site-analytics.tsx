import { CLARITY_ENABLED, CLARITY_ID, GA_ENABLED, GA_ID } from './ga-id';
import { CookieConsent } from './cookie-consent';

// The public site and the signup pages: the cookie notice, and GA4 and
// Microsoft Clarity only after the visitor accepts. Never as a page tracker
// inside the app: its URLs carry customers' conversations and contacts (the
// app only sends the purchase event, and only with consent, see events.ts).
export function SiteAnalytics() {
  if (!GA_ENABLED && !CLARITY_ENABLED) return null;
  return <CookieConsent gaId={GA_ENABLED ? GA_ID : null} clarityId={CLARITY_ENABLED ? CLARITY_ID : null} />;
}
