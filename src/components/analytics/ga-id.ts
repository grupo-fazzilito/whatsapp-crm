/** Google Analytics 4 measurement ID (override with NEXT_PUBLIC_GA_ID). */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || 'G-QR710MFT5T';

/** Analytics only runs in production: no visits from local development. */
export const GA_ENABLED = process.env.NODE_ENV === 'production' && !!GA_ID;

/** Microsoft Clarity project ID (override with NEXT_PUBLIC_CLARITY_ID). */
export const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID || '100xxnjcpk4';

export const CLARITY_ENABLED = process.env.NODE_ENV === 'production' && !!CLARITY_ID;
