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

export type LocalFile = { uri: string; name: string; type: string };

/**
 * Uploads a local file to a storage bucket through POST /api/files/upload → `{ path, url }`.
 * `folder` gets a random name inside the owner's prefix; `path` is an exact path (with `upsert`).
 * attachments: private, url signed for 1 h. avatars / catalog: public url, images only.
 */
export async function uploadFile(
  file: LocalFile,
  opts: { bucket: 'attachments' | 'avatars' | 'catalog'; folder?: string; path?: string; upsert?: boolean },
): Promise<{ path: string; url: string }> {
  const form = new FormData();
  // React Native's FormData accepts { uri, name, type } for files.
  form.append('file', file as unknown as Blob);
  form.append('bucket', opts.bucket);
  if (opts.folder) form.append('folder', opts.folder);
  if (opts.path) form.append('path', opts.path);
  if (opts.upsert) form.append('upsert', 'true');
  const res = await fetch(`${API_URL}/api/files/upload`, {
    method: 'POST',
    headers: { accept: 'application/json', cookie: await authCookieHeader() },
    body: form,
    credentials: 'omit',
  });
  const data = (await res.json().catch(() => null)) as { path?: string; url?: string; error?: string } | null;
  if (!res.ok || !data?.url || !data.path) {
    const code = data?.error ?? `HTTP ${res.status}`;
    const msg =
      code === 'file_too_large'
        ? 'El archivo es demasiado pesado.'
        : code === 'images_only'
          ? 'Solo se aceptan imágenes.'
          : code;
    throw new ApiError(msg, res.status, data);
  }
  return { path: data.path, url: data.url };
}

/** Sample file of a WhatsApp template header (admins) → public url Meta can fetch. */
export async function uploadTemplateMedia(file: LocalFile): Promise<string> {
  const form = new FormData();
  form.append('file', file as unknown as Blob);
  const res = await fetch(`${API_URL}/api/whatsapp/templates/media`, {
    method: 'POST',
    headers: { accept: 'application/json', cookie: await authCookieHeader() },
    body: form,
    credentials: 'omit',
  });
  const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (!res.ok || !data?.url) throw new ApiError(data?.error ?? `HTTP ${res.status}`, res.status, data);
  return data.url;
}

/** A chat attachment (private bucket, signed url reachable by Meta, so it can be sent as media). */
export function uploadAttachment(file: LocalFile, folder: string): Promise<{ path: string; url: string }> {
  return uploadFile(file, { bucket: 'attachments', folder });
}
