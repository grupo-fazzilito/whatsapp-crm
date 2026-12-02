import * as WebBrowser from 'expo-web-browser';

import { API_URL } from './config';

/**
 * Opens a page of the Whasalia web app in the in-app browser (sign-up,
 * creating a business…). Never the plans or payment pages.
 */
export function openWeb(path: string) {
  return WebBrowser.openBrowserAsync(`${API_URL}${path}`).catch(() => null);
}
