import * as SecureStore from 'expo-secure-store';
import { Appearance } from 'react-native';

/**
 * The header's sun / moon button, as on the web: the chosen mode is kept on
 * this phone and applied app-wide (RN Appearance override). Until the person
 * picks one, the app follows the phone's setting.
 */
const KEY = 'whasalia.mtheme';

export async function restoreThemeMode(): Promise<void> {
  try {
    const saved = await SecureStore.getItemAsync(KEY);
    if (saved === 'light' || saved === 'dark') Appearance.setColorScheme(saved);
  } catch {
    // Keep the phone's setting.
  }
}

export function setThemeMode(mode: 'light' | 'dark'): void {
  Appearance.setColorScheme(mode);
  SecureStore.setItemAsync(KEY, mode).catch(() => {});
}
