import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, useTheme } from '@/theme';

import { Text } from './text';

/** Bottom sheet (plain Modal): pickers, filters, quick forms. */
export function Sheet({
  visible,
  onClose,
  title,
  children,
  footer,
  scroll = true,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: Math.max(insets.bottom, 12) },
          ]}>
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            <Text variant="heading" style={styles.flex} accessibilityRole="header">
              {title}
            </Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cerrar">
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </Pressable>
          </View>
          {scroll ? (
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.body, styles.flexShrink]}>{children}</View>
          )}
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** One selectable row inside a Sheet (radio / checkbox look). */
export function SheetOption({
  label,
  description,
  selected,
  multi,
  icon,
  onPress,
  danger,
}: {
  label: string;
  description?: string | null;
  selected?: boolean;
  multi?: boolean;
  icon?: ReactNode;
  onPress: () => void;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  const mark = multi ? (selected ? 'checkbox' : 'square-outline') : selected ? 'checkmark-circle' : null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multi ? 'checkbox' : 'button'}
      accessibilityState={{ selected: !!selected, checked: multi ? !!selected : undefined }}
      style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.surfaceAlt }]}>
      {icon}
      <View style={styles.flex}>
        <Text variant="body" color={danger ? colors.danger : undefined}>
          {label}
        </Text>
        {description ? (
          <Text variant="caption" muted numberOfLines={2}>
            {description}
          </Text>
        ) : null}
      </View>
      {mark ? <Ionicons name={mark} size={22} color={selected ? colors.primary : colors.textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: radius.xl + 6,
    borderTopRightRadius: radius.xl + 6,
    borderWidth: StyleSheet.hairlineWidth,
  },
  grabber: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, marginTop: 8 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  body: { paddingHorizontal: 12, paddingBottom: 12 },
  footer: { paddingHorizontal: 20, paddingTop: 8, gap: 10 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: radius.lg,
    minHeight: 48,
  },
});
