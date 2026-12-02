/**
 * Base URL of the Whasalia web app (all data comes from its API).
 *
 * - EXPO_PUBLIC_API_URL wins when set (e.g. the local web server:
 *   `EXPO_PUBLIC_API_URL=http://192.168.1.11:3001` in .env.local, with
 *   `npm run start:lan` on the same Wi-Fi).
 * - Otherwise production, in development too (Expo Go through the tunnel).
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  return 'https://whasalia.com';
}

export const API_URL = resolveApiUrl();

/** App scheme (app.json) — also a trusted origin on the server. */
export const APP_SCHEME = 'whasalia';
