import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { api } from './api';

const TOKEN_KEY = 'whasalia_push_token';

// Banner + sound while the app is open too (the realtime stream refreshes the screen).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Expo Go cannot receive remote push (SDK 53+): only development / store builds. */
export function pushSupported(): boolean {
  return Device.isDevice && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
}

/**
 * Asks for permission (once), gets this phone's Expo push token and registers
 * it on the server (POST /api/push/devices). Silent when not possible.
 */
export async function registerForPush(): Promise<void> {
  if (!pushSupported()) return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Mensajes y avisos',
        // The enum lives in a .types file the import plugin cannot see; tsc checks it.
        // eslint-disable-next-line import/namespace
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: '#10b981',
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api('/api/push/devices', { body: { token, platform: Platform.OS === 'ios' ? 'ios' : 'android' } });
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch (err) {
    console.warn('[push] register failed', err);
  }
}

/** Sign-out: this phone stops getting that person's notifications. */
export async function unregisterPush(): Promise<void> {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) return;
    await api('/api/push/devices', { method: 'DELETE', body: { token } }).catch(() => {});
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // nothing to undo
  }
}

export type PushData = { workspaceId?: string; conversationId?: string; orderId?: string; type?: string };
