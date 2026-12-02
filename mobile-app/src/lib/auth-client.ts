import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';

import { API_URL, APP_SCHEME } from './config';

/**
 * Better Auth client against the web server (same users and sessions as
 * whasalia.com). The session cookie lives in SecureStore and is sent as a
 * cookie header (see lib/api.ts).
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    expoClient({
      scheme: APP_SCHEME,
      storagePrefix: 'whasalia',
      // Server cookies are cnx.* (advanced.cookiePrefix in ../src/lib/auth/server.ts).
      cookiePrefix: 'cnx',
      storage: SecureStore,
    }),
  ],
});
