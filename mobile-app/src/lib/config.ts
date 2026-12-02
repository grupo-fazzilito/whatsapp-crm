import Constants from 'expo-constants';

/**
 * Base URL of the Whasalia web app (all data comes from its API).
 *
 * - EXPO_PUBLIC_API_URL wins when set (e.g. a staging server).
 * - In development, the web server on port 3001 of the computer that runs
 *   Metro (Expo Go on a phone reaches it through the LAN IP).
 * - Release builds: production.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  if (__DEV__) {
    const host = Constants.expoConfig?.hostUri?.split(':')[0];
    if (host) return `http://${host}:3001`;
    return 'http://localhost:3001';
  }
  return 'https://whasalia.com';
}

export const API_URL = resolveApiUrl();

/** App scheme (app.json) — also a trusted origin on the server. */
export const APP_SCHEME = 'whasalia';
