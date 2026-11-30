import { GoogleAnalytics } from '@next/third-parties/google';

// Google Analytics 4 on the public site and the signup pages, only in
// production (no visits from local development). Never inside the app:
// its URLs carry customers' conversations and contacts.
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || 'G-QR710MFT5T';

export function SiteAnalytics() {
  if (process.env.NODE_ENV !== 'production' || !GA_ID) return null;
  return <GoogleAnalytics gaId={GA_ID} />;
}
