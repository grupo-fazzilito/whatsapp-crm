// Downloads a signed-in file of the web API (receipt PDF, backup ZIP) to the
// cache and opens the system share sheet, so it can be saved or opened.
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { authCookieHeader } from './api';
import { API_URL } from './config';

/** Throws an Error whose message has the HTTP status when the server refuses. */
export async function downloadAndShare(path: string, opts: { mimeType: string; title: string }): Promise<void> {
  const dir = new Directory(Paths.cache, 'downloads');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const file: File = await File.downloadFileAsync(`${API_URL}${path}`, dir, {
    headers: { cookie: await authCookieHeader() },
    idempotent: true,
  });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Este dispositivo no permite compartir archivos.');
  await Sharing.shareAsync(file.uri, { mimeType: opts.mimeType, dialogTitle: opts.title });
}
