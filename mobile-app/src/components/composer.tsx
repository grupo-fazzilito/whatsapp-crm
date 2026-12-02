import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, ApiError, uploadAttachment } from '@/lib/api';
import { useQuickReplies, type SendBody } from '@/lib/queries';
import type { QuickReply } from '@/lib/types';
import { fonts, radius, useTheme } from '@/theme';

import { TemplateSheet } from './template-sheet';
import { Button } from './ui/button';
import { Sheet, SheetOption } from './ui/sheet';
import { Text } from './ui/text';

type Mode = 'reply' | 'note';

type PickedFile = { uri: string; name: string; type: string; kind: 'image' | 'video' | 'audio' | 'document' };

function kindOf(mime: string): PickedFile['kind'] {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return 'document';
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

/**
 * Reply box: text, internal notes, photos / videos / documents, quick replies
 * ("/" or the + menu) and WhatsApp templates (after the 24 h window).
 */
export function Composer({
  conversationId,
  channelId,
  channelType,
  onSend,
  onNote,
  windowClosed,
}: {
  conversationId: string;
  channelId: string | null;
  channelType: string | null;
  onSend: (body: SendBody) => Promise<unknown>;
  onNote: (text: string) => Promise<unknown>;
  /** The channel's reply window expired (customer has to write first, or a template on WhatsApp). */
  windowClosed: boolean;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('reply');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [quickSheet, setQuickSheet] = useState(false);
  const [templateSheet, setTemplateSheet] = useState(false);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [caption, setCaption] = useState('');
  const [qrAttachments, setQrAttachments] = useState<QuickReply['attachments']>([]);
  const quickReplies = useQuickReplies();
  const whatsapp = channelType === 'whatsapp';
  const replyBlocked = mode === 'reply' && windowClosed;

  // "/shortcut" at the start of the box suggests quick replies.
  const slash = mode === 'reply' && text.startsWith('/') && !text.includes('\n') ? text.slice(1).toLowerCase() : null;
  const suggestions = useMemo(() => {
    if (slash === null) return [];
    return (quickReplies.data ?? [])
      .filter((q) => q.shortcut.toLowerCase().includes(slash) || q.title.toLowerCase().includes(slash))
      .slice(0, 5);
  }, [slash, quickReplies.data]);

  const canSend = (text.trim().length > 0 || qrAttachments.length > 0) && !busy && !replyBlocked;

  function applyQuickReply(q: QuickReply) {
    setText(q.body);
    setQrAttachments(q.attachments ?? []);
    setQuickSheet(false);
  }

  async function sendQuickReplyAttachments() {
    if (!qrAttachments.length) return;
    const paths = qrAttachments.filter((a) => a.path).map((a) => a.path!);
    let signed: Record<string, string> = {};
    if (paths.length) {
      signed = (
        await api<{ urls: Record<string, string> }>('/api/files/sign', { body: { bucket: 'attachments', paths } })
      ).urls;
    }
    for (const a of qrAttachments) {
      const url = a.path ? signed[a.path] : a.url;
      if (url)
        await onSend({
          message_type: a.type,
          media_url: url,
          content_text: a.type === 'document' ? a.name : undefined,
        });
    }
    setQrAttachments([]);
  }

  async function send() {
    if (!canSend) return;
    const value = text.trim();
    setBusy(true);
    setError(null);
    setText('');
    try {
      if (mode === 'note') await onNote(value);
      else {
        if (value) await onSend({ message_type: 'text', content_text: value });
        await sendQuickReplyAttachments();
      }
    } catch (err) {
      setText(value); // keep it so the agent can retry
      setError(errorText(err, mode === 'note' ? 'No se pudo guardar la nota.' : 'No se pudo enviar el mensaje.'));
    } finally {
      setBusy(false);
    }
  }

  async function pick(source: 'library' | 'camera' | 'document') {
    setMenu(false);
    setError(null);
    try {
      if (source === 'document') {
        const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
        if (res.canceled || !res.assets?.[0]) return;
        const a = res.assets[0];
        const type = a.mimeType || 'application/octet-stream';
        setFile({ uri: a.uri, name: a.name, type, kind: kindOf(type) === 'image' ? 'image' : 'document' });
      } else {
        if (source === 'camera') {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            setError('Activa el permiso de cámara en los ajustes del teléfono.');
            return;
          }
        }
        const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images', 'videos'], quality: 0.8 };
        const res =
          source === 'camera'
            ? await ImagePicker.launchCameraAsync(opts)
            : await ImagePicker.launchImageLibraryAsync(opts);
        if (res.canceled || !res.assets?.[0]) return;
        const a = res.assets[0];
        const type = a.mimeType || (a.type === 'video' ? 'video/mp4' : 'image/jpeg');
        const ext = type.split('/')[1]?.split(';')[0] || 'jpg';
        setFile({ uri: a.uri, name: a.fileName || `foto-${Date.now()}.${ext}`, type, kind: kindOf(type) });
      }
      setCaption(text.trim());
    } catch {
      setError('No se pudo abrir el archivo.');
    }
  }

  async function sendFile() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const up = await uploadAttachment(file, conversationId);
      await onSend({
        message_type: file.kind,
        media_url: up.url,
        content_text: caption.trim() || (file.kind === 'document' ? file.name : undefined),
      });
      if (caption.trim() && caption.trim() === text.trim()) setText('');
      setFile(null);
      setCaption('');
    } catch (err) {
      setError(errorText(err, 'No se pudo enviar el archivo.'));
      setFile(null);
    } finally {
      setBusy(false);
    }
  }

  const noteBg = colors.warningSoft;

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 8) },
      ]}>
      {error ? (
        <Notice icon="alert-circle" color={colors.danger} bg={colors.dangerSoft}>
          {error}
        </Notice>
      ) : null}

      {replyBlocked ? (
        <View style={[styles.notice, { backgroundColor: colors.warningSoft }]}>
          <Ionicons name="time-outline" size={16} color={colors.warning} />
          <View style={styles.flex}>
            <Text variant="caption" color={colors.warning}>
              {whatsapp
                ? 'Pasaron más de 24 h desde el último mensaje del cliente. Para escribirle, envía una plantilla aprobada.'
                : 'La ventana para responder en este canal ya cerró. Podrás escribir cuando el cliente vuelva a enviar un mensaje.'}
            </Text>
          </View>
          {whatsapp ? (
            <Pressable onPress={() => setTemplateSheet(true)} accessibilityRole="button" hitSlop={8}>
              <Text variant="label" color={colors.primary}>
                Plantilla
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {suggestions.length ? (
        <View style={[styles.suggest, { borderColor: colors.border, backgroundColor: colors.elevated }]}>
          {suggestions.map((q) => (
            <Pressable
              key={q.id}
              onPress={() => applyQuickReply(q)}
              style={({ pressed }) => [styles.suggestRow, pressed && { backgroundColor: colors.surfaceAlt }]}>
              <Text variant="label" color={colors.primary}>
                /{q.shortcut}
              </Text>
              <Text variant="caption" muted numberOfLines={1} style={styles.flex}>
                {q.title || q.body}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {qrAttachments.length ? (
        <Notice icon="attach" color={colors.primary} bg={colors.primarySoft} onClose={() => setQrAttachments([])}>
          {`Se enviarán ${qrAttachments.length} adjunto${qrAttachments.length > 1 ? 's' : ''} de la respuesta rápida.`}
        </Notice>
      ) : null}

      <View style={styles.modes} accessibilityRole="tablist">
        {(['reply', 'note'] as const).map((m) => {
          const active = mode === m;
          return (
            <Pressable
              key={m}
              onPress={() => setMode(m)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.mode, active && { backgroundColor: m === 'note' ? noteBg : colors.primarySoft }]}>
              <Ionicons
                name={m === 'note' ? 'lock-closed-outline' : 'chatbubble-outline'}
                size={13}
                color={active ? (m === 'note' ? colors.warning : colors.primary) : colors.textMuted}
              />
              <Text
                variant="caption"
                color={active ? (m === 'note' ? colors.warning : colors.primary) : colors.textMuted}>
                {m === 'note' ? 'Nota interna' : 'Responder'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!replyBlocked ? (
        <View style={styles.row}>
          {mode === 'reply' ? (
            <Pressable
              onPress={() => setMenu(true)}
              accessibilityRole="button"
              accessibilityLabel="Adjuntar, respuestas rápidas y plantillas"
              style={[styles.iconBtn, { backgroundColor: colors.surfaceAlt }]}>
              <Ionicons name="add" size={24} color={colors.text} />
            </Pressable>
          ) : null}
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={
              mode === 'note'
                ? 'Nota para tu equipo (el cliente no la ve)'
                : 'Escribe un mensaje o / para respuestas rápidas'
            }
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            multiline
            style={[
              styles.input,
              { backgroundColor: mode === 'note' ? noteBg : colors.surfaceAlt, color: colors.text },
            ]}
            accessibilityLabel={mode === 'note' ? 'Nota interna' : 'Mensaje'}
          />
          <Pressable
            onPress={send}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel={mode === 'note' ? 'Guardar nota' : 'Enviar'}
            style={({ pressed }) => [
              styles.send,
              {
                backgroundColor: canSend
                  ? mode === 'note'
                    ? colors.warning
                    : pressed
                      ? colors.primaryPressed
                      : colors.primary
                  : colors.surfaceAlt,
              },
            ]}>
            {busy ? (
              <ActivityIndicator color={colors.onPrimary} size="small" />
            ) : (
              <Ionicons
                name={mode === 'note' ? 'checkmark' : 'send'}
                size={18}
                color={canSend ? colors.onPrimary : colors.textMuted}
              />
            )}
          </Pressable>
        </View>
      ) : null}

      <Sheet visible={menu} onClose={() => setMenu(false)} title="Enviar">
        <SheetOption
          label="Foto o video de la galería"
          icon={<MenuIcon name="images-outline" />}
          onPress={() => pick('library')}
        />
        <SheetOption label="Tomar foto" icon={<MenuIcon name="camera-outline" />} onPress={() => pick('camera')} />
        <SheetOption
          label="Documento"
          description="PDF y otros archivos, hasta 16 MB"
          icon={<MenuIcon name="document-outline" />}
          onPress={() => pick('document')}
        />
        <SheetOption
          label="Respuesta rápida"
          icon={<MenuIcon name="flash-outline" />}
          onPress={() => {
            setMenu(false);
            setQuickSheet(true);
          }}
        />
        {whatsapp ? (
          <SheetOption
            label="Plantilla de WhatsApp"
            icon={<MenuIcon name="reader-outline" />}
            onPress={() => {
              setMenu(false);
              setTemplateSheet(true);
            }}
          />
        ) : null}
      </Sheet>

      <Sheet visible={quickSheet} onClose={() => setQuickSheet(false)} title="Respuestas rápidas">
        {quickReplies.isPending ? (
          <ActivityIndicator color={colors.primary} style={styles.pad} />
        ) : !quickReplies.data?.length ? (
          <Text muted style={styles.pad}>
            Aún no tienes respuestas rápidas. Créalas en whasalia.com, en Ajustes de la bandeja.
          </Text>
        ) : (
          quickReplies.data.map((q) => (
            <SheetOption
              key={q.id}
              label={`/${q.shortcut}${q.title ? ` · ${q.title}` : ''}`}
              description={`${q.body}${q.attachments?.length ? `  📎 ${q.attachments.length}` : ''}`}
              onPress={() => applyQuickReply(q)}
            />
          ))
        )}
      </Sheet>

      <TemplateSheet
        visible={templateSheet}
        onClose={() => setTemplateSheet(false)}
        channelId={channelId}
        onSend={async (body) => {
          await onSend(body);
          setTemplateSheet(false);
        }}
      />

      <Sheet
        visible={!!file}
        onClose={() => (busy ? null : setFile(null))}
        title={file?.kind === 'document' ? 'Enviar documento' : file?.kind === 'video' ? 'Enviar video' : 'Enviar foto'}
        footer={<Button title="Enviar" onPress={sendFile} loading={busy} />}>
        {file ? (
          <View style={styles.preview}>
            {file.kind === 'image' ? (
              <Image source={{ uri: file.uri }} style={styles.previewImg} contentFit="contain" />
            ) : (
              <View style={[styles.fileBox, { backgroundColor: colors.surfaceAlt }]}>
                <Ionicons
                  name={file.kind === 'video' ? 'videocam-outline' : 'document-outline'}
                  size={28}
                  color={colors.text}
                />
                <Text numberOfLines={2} style={styles.flex}>
                  {file.name}
                </Text>
              </View>
            )}
            <TextInput
              value={caption}
              onChangeText={setCaption}
              placeholder="Agrega un mensaje (opcional)"
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.primary}
              multiline
              style={[styles.input, styles.caption, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
              accessibilityLabel="Mensaje del archivo"
            />
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

function MenuIcon({ name }: { name: keyof typeof Ionicons.glyphMap }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.menuIcon, { backgroundColor: colors.primarySoft }]}>
      <Ionicons name={name} size={20} color={colors.primary} />
    </View>
  );
}

function Notice({
  icon,
  color,
  bg,
  children,
  onClose,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
  children: string;
  onClose?: () => void;
}) {
  return (
    <View style={[styles.notice, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={16} color={color} />
      <Text variant="caption" color={color} style={styles.flex}>
        {children}
      </Text>
      {onClose ? (
        <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Quitar">
          <Ionicons name="close" size={16} color={color} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 10, paddingTop: 6, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  modes: { flexDirection: 'row', gap: 6 },
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 140,
    borderRadius: radius.xl,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  caption: { flex: 0, minHeight: 48 },
  iconBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  send: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: radius.md },
  suggest: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, overflow: 'hidden' },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  menuIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  preview: { gap: 12, paddingHorizontal: 8 },
  previewImg: { width: '100%', height: 280, borderRadius: radius.lg },
  fileBox: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.lg },
  pad: { padding: 16 },
  flex: { flex: 1 },
});
