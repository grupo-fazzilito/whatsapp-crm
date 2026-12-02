import * as SecureStore from 'expo-secure-store';

const KEY = 'whasalia_ws_id';

/** Active business chosen in the app (sent as the ws_id cookie). */
let current: string | null | undefined;

export async function loadWorkspaceId(): Promise<string | null> {
  if (current === undefined) current = await SecureStore.getItemAsync(KEY).catch(() => null);
  return current ?? null;
}

export async function saveWorkspaceId(id: string | null): Promise<void> {
  current = id;
  if (id) await SecureStore.setItemAsync(KEY, id);
  else await SecureStore.deleteItemAsync(KEY);
}
