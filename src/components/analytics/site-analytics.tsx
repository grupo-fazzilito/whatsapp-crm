import { GoogleAnalytics } from '@next/third-parties/google';
import { GA_ENABLED, GA_ID } from './ga-id';

// Google Analytics 4 on the public site and the signup pages. Never as a
// page tracker inside the app: its URLs carry customers' conversations and
// contacts (the app only sends the purchase event, see events.ts).
export function SiteAnalytics() {
  if (!GA_ENABLED) return null;
  return <GoogleAnalytics gaId={GA_ID} />;
}
