import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, View } from 'react-native';

import { absoluteUrl, isOwnUrl } from '@/lib/api';
import { clockTime } from '@/lib/format';
import type { Message } from '@/lib/types';
import { fonts, radius, useTheme } from '@/theme';

import { Text } from './ui/text';

const MEDIA_LABEL: Record<string, { icon: keyof typeof Ionicons.glyphMap; label: string }> = {
  image: { icon: 'image-outline', label: 'Imagen' },
  video: { icon: 'videocam-outline', label: 'Video' },
  audio: { icon: 'mic-outline', label: 'Audio' },
  document: { icon: 'document-outline', label: 'Documento' },
  sticker: { icon: 'happy-outline', label: 'Sticker' },
  location: { icon: 'location-outline', label: 'Ubicación' },
  template: { icon: 'reader-outline', label: 'Plantilla' },
};

function StatusIcon({ status, color, readColor }: { status: string; color: string; readColor: string }) {
  if (status === 'failed') return <Ionicons name="alert-circle" size={14} color="#f04438" />;
  if (status === 'read') return <Ionicons name="checkmark-done" size={15} color={readColor} />;
  if (status === 'delivered') return <Ionicons name="checkmark-done" size={15} color={color} />;
  if (status === 'pending' || status === 'sending') return <Ionicons name="time-outline" size={13} color={color} />;
  return <Ionicons name="checkmark" size={15} color={color} />;
}

export function MessageBubble({ message, cookie }: { message: Message; cookie: string }) {
  const { colors } = useTheme();

  if (message.content_type === 'system') {
    return (
      <View style={styles.systemWrap}>
        <Text variant="caption" muted style={[styles.system, { backgroundColor: colors.surfaceAlt }]}>
          {message.content_text}
        </Text>
      </View>
    );
  }

  const outgoing = message.sender_type !== 'customer';
  const bot = message.sender_type === 'bot';
  const internal = message.is_internal;
  const bg = internal ? colors.warningSoft : !outgoing ? colors.bubbleIn : bot ? colors.bubbleBot : colors.bubbleOut;
  const fg = outgoing && !bot && !internal ? colors.bubbleOutText : colors.text;
  const meta = outgoing && !bot && !internal ? colors.bubbleOutText : colors.textMuted;

  const media = message.content_type !== 'text' ? MEDIA_LABEL[message.content_type] : undefined;
  const showImage = (message.content_type === 'image' || message.content_type === 'sticker') && !!message.media_url;
  const text = message.content_text || (message.content_type === 'audio' ? message.transcript : null);
  // The in-app browser has no session: only signed or external links open there.
  const openable =
    !!message.media_url &&
    ['document', 'video', 'audio'].includes(message.content_type) &&
    (!isOwnUrl(message.media_url) || message.media_url.includes('sig='));

  return (
    <View style={[styles.row, outgoing ? styles.right : styles.left]}>
      <View
        style={[
          styles.bubble,
          { backgroundColor: bg, borderColor: colors.border },
          !outgoing && styles.bubbleIn,
          outgoing ? styles.tailRight : styles.tailLeft,
        ]}>
        {internal || bot ? (
          <View style={styles.tag}>
            <Ionicons
              name={internal ? 'lock-closed' : 'sparkles'}
              size={11}
              color={internal ? colors.warning : colors.primary}
            />
            <Text variant="caption" color={internal ? colors.warning : colors.primary} style={styles.tagText}>
              {internal ? 'Nota interna' : 'Agente IA'}
            </Text>
          </View>
        ) : null}

        {showImage ? (
          <Image
            source={{
              uri: absoluteUrl(message.media_url!),
              headers: isOwnUrl(message.media_url!) ? { cookie } : undefined,
            }}
            style={styles.image}
            contentFit="cover"
            transition={150}
            accessibilityLabel="Imagen"
          />
        ) : media ? (
          <Pressable
            disabled={!openable}
            onPress={() => WebBrowser.openBrowserAsync(absoluteUrl(message.media_url!)).catch(() => null)}
            accessibilityRole={openable ? 'link' : undefined}
            style={styles.media}>
            <Ionicons name={media.icon} size={18} color={fg} />
            <Text variant="label" color={fg} style={openable ? styles.link : undefined}>
              {message.content_type === 'template' && message.template_name
                ? `Plantilla: ${message.template_name}`
                : openable
                  ? `Abrir ${media.label.toLowerCase()}`
                  : media.label}
            </Text>
          </Pressable>
        ) : null}

        {text ? (
          <Text color={fg} selectable>
            {text}
          </Text>
        ) : null}

        <View style={styles.meta}>
          <Text variant="caption" color={meta} style={styles.time}>
            {clockTime(message.created_at)}
          </Text>
          {outgoing && !internal ? <StatusIcon status={message.status} color={meta} readColor="#34b7f1" /> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 12, marginVertical: 2, flexDirection: 'row' },
  left: { justifyContent: 'flex-start' },
  right: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '82%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.xl, gap: 4 },
  bubbleIn: { borderWidth: StyleSheet.hairlineWidth },
  tailLeft: { borderBottomLeftRadius: 4 },
  tailRight: { borderBottomRightRadius: 4 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tagText: { fontFamily: fonts.semibold, fontSize: 11 },
  image: { width: 220, height: 220, borderRadius: radius.lg },
  media: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  link: { textDecorationLine: 'underline' },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  time: { fontSize: 11, opacity: 0.85 },
  systemWrap: { alignItems: 'center', marginVertical: 6, paddingHorizontal: 24 },
  system: {
    textAlign: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});
