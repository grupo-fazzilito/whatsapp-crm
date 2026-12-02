import Constants from 'expo-constants';

/**
 * Base URL of the Whasalia web app (all data comes from its API).
 *
 * - EXPO_PUBLIC_API_URL wins when set (e.g. a staging server).
 * - In development on the same Wi-Fi (`npm run start:lan`), the web server on
 *   port 3001 of the computer that runs Metro, through its LAN IP.
 * - With `npm start` (tunnel) the phone cannot reach the computer directly:
 *   EXPO_PUBLIC_API_URL must point to a public tunnel of port 3001.
 * - Release builds: production.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  if (__DEV__) {
    const host = Constants.expoConfig?.hostUri?.split(':')[0];
    // A tunnel host (*.exp.direct) does not serve the API, only Metro.
    if (host && /^(\d{1,3}\.){3}\d{1,3}$|^localhost$/.test(host)) return `http://${host}:3001`;
    console.warn('EXPO_PUBLIC_API_URL is not set: with a tunnel, point it to a public URL of the web server.');
    return 'http://localhost:3001';
  }
  return 'https://whasalia.com';
}

export const API_URL = resolveApiUrl();

/** App scheme (app.json) — also a trusted origin on the server. */
export const APP_SCHEME = 'whasalia';
