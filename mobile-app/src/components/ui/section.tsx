import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, useTheme } from '@/theme';

import { Text } from './text';

/** Titled card used on the detail screens. */
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: { label: string; onPress: () => void };
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text variant="label" muted style={styles.flex} accessibilityRole="header">
          {title.toUpperCase()}
        </Text>
        {action ? (
          <Pressable onPress={action.onPress} hitSlop={8} accessibilityRole="button">
            <Text variant="label" color={colors.primary}>
              {action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>{children}</View>
    </View>
  );
}

/** Label / value row with an optional chevron (tappable). */
export function Row({
  icon,
  label,
  value,
  onPress,
  last,
  right,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string | null;
  onPress?: () => void;
  last?: boolean;
  right?: ReactNode;
}) {
  const { colors } = useTheme();
  const content = (
    <>
      {icon ? <Ionicons name={icon} size={20} color={colors.textMuted} /> : null}
      <View style={styles.flex}>
        <Text variant={value !== undefined ? 'caption' : 'body'} muted={value !== undefined}>
          {label}
        </Text>
        {value !== undefined ? <Text numberOfLines={2}>{value || '—'}</Text> : null}
      </View>
      {right}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </>
  );
  const style = [
    styles.row,
    !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  ];
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [...style, pressed && { backgroundColor: colors.surfaceAlt }]}>
      {content}
    </Pressable>
  ) : (
    <View style={style}>{content}</View>
  );
}

/** Small colored pill (tags, statuses). */
export function Pill({ label, color, onRemove }: { label: string; color?: string | null; onRemove?: () => void }) {
  const { colors } = useTheme();
  const c = color || colors.textMuted;
  return (
    <View style={[styles.pill, { borderColor: c, backgroundColor: `${c}22` }]}>
      <Text variant="label" color={colors.text} numberOfLines={1}>
        {label}
      </Text>
      {onRemove ? (
        <Pressable onPress={onRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Quitar ${label}`}>
          <Ionicons name="close" size={14} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  card: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 52,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    maxWidth: '100%',
  },
});
