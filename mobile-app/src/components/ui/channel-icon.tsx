import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

const ICONS: Record<string, { name: keyof typeof Ionicons.glyphMap; color?: string; label: string }> = {
  whatsapp: { name: 'logo-whatsapp', color: '#25D366', label: 'WhatsApp' },
  instagram: { name: 'logo-instagram', color: '#E1306C', label: 'Instagram' },
  messenger: { name: 'logo-facebook', color: '#0084FF', label: 'Messenger' },
  tiktok: { name: 'logo-tiktok', label: 'TikTok' },
  telegram: { name: 'paper-plane', color: '#229ED9', label: 'Telegram' },
  webchat: { name: 'globe-outline', label: 'Chat web' },
};

export function channelLabel(type: string | null): string {
  return (type && ICONS[type]?.label) || 'Canal';
}

/** Small round channel badge (sits on the avatar corner). */
export function ChannelIcon({ type, size = 18 }: { type: string | null; size?: number }) {
  const { colors } = useTheme();
  const icon = (type && ICONS[type]) || ICONS.webchat;
  return (
    <View
      accessibilityLabel={icon.label}
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.surface,
          borderColor: colors.background,
        },
      ]}>
      <Ionicons name={icon.name} size={size * 0.68} color={icon.color ?? colors.text} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
});
