import { authClient } from './auth-client';
import { API_URL } from './config';
import { loadWorkspaceId } from './workspace-store';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(message);
  }
}

/**
 * Cookie header for the web API: the Better Auth session plus the active
 * business (ws_id, read by requireWorkspace on the server).
 */
export async function authCookieHeader(): Promise<string> {
  const [session, ws] = await Promise.all([authClient.getCookie(), loadWorkspaceId()]);
  return [session, ws ? `ws_id=${ws}` : ''].filter(Boolean).join('; ');
}

type Json = Record<string, unknown> | unknown[];

/** fetch() to the web API with the session; throws ApiError on non-2xx. */
export async function api<T>(path: string, init: { method?: string; body?: Json } = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json', cookie: await authCookieHeader() };
  if (init.body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    // Cookies are managed by hand (SecureStore), not by the native cookie jar.
    credentials: 'omit',
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const err = data && typeof data === 'object' ? (data as { error?: unknown }).error : undefined;
    const msg = typeof err === 'string' && err ? err : `HTTP ${res.status}`;
    throw new ApiError(msg, res.status, data);
  }
  return data as T;
}

/** Absolute URL for API paths stored relative (e.g. /api/media/...). */
export function absoluteUrl(url: string): string {
  return /^https?:\/\//.test(url) ? url : `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

/** Needs the session cookie to load (our own server). */
export function isOwnUrl(url: string): boolean {
  return !/^https?:\/\//.test(url) || url.startsWith(API_URL);
}

/**
 * Uploads a local file (camera / gallery / documents) to the private
 * `attachments` bucket → `{ path, url }` (url signed for 1 h, reachable by
 * Meta, so it can be sent as media).
 */
export async function uploadAttachment(
  file: { uri: string; name: string; type: string },
  folder: string,
): Promise<{ path: string; url: string }> {
  const form = new FormData();
  // React Native's FormData accepts { uri, name, type } for files.
  form.append('file', file as unknown as Blob);
  form.append('bucket', 'attachments');
  form.append('folder', folder);
  const res = await fetch(`${API_URL}/api/files/upload`, {
    method: 'POST',
    headers: { accept: 'application/json', cookie: await authCookieHeader() },
    body: form,
    credentials: 'omit',
  });
  const data = (await res.json().catch(() => null)) as { path?: string; url?: string; error?: string } | null;
  if (!res.ok || !data?.url || !data.path) {
    const code = data?.error ?? `HTTP ${res.status}`;
    throw new ApiError(code === 'file_too_large' ? 'El archivo pesa más de 16 MB.' : code, res.status, data);
  }
  return { path: data.path, url: data.url };
}
