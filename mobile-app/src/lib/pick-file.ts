import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import type { LocalFile } from './api';

export type PickSource = 'library' | 'camera' | 'document';

/** Opens the gallery, the camera or the files app; null when cancelled. Throws a Spanish message on a missing permission. */
export async function pickFile(
  source: PickSource,
  opts: { imagesOnly?: boolean; noCrop?: boolean; types?: string[] } = {},
): Promise<LocalFile | null> {
  if (source === 'document') {
    const res = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: false,
      ...(opts.types ? { type: opts.types } : {}),
    });
    const a = res.canceled ? null : res.assets?.[0];
    return a ? { uri: a.uri, name: a.name, type: a.mimeType || 'application/octet-stream' } : null;
  }
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Activa el permiso de cámara en los ajustes del teléfono.');
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: opts.imagesOnly ? ['images'] : ['images', 'videos'],
    quality: 0.8,
    allowsEditing: opts.imagesOnly && !opts.noCrop,
    aspect: opts.imagesOnly && !opts.noCrop ? [1, 1] : undefined,
  };
  const res =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const a = res.canceled ? null : res.assets?.[0];
  if (!a) return null;
  const type = a.mimeType || (a.type === 'video' ? 'video/mp4' : 'image/jpeg');
  const ext = type.split('/')[1]?.split(';')[0] || 'jpg';
  return { uri: a.uri, name: a.fileName || `archivo-${Date.now()}.${ext}`, type };
}

/** Attachment kind for a mime type (same groups as the web). */
export function attachmentKind(type: string): 'image' | 'video' | 'audio' | 'document' {
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('audio/')) return 'audio';
  return 'document';
}
