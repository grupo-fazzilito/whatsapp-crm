import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, radius, useTheme } from '@/theme';

import { Text } from './ui/text';

export function Composer({
  onSend,
  sending,
  disabledReason,
  error,
}: {
  onSend: (text: string) => Promise<unknown>;
  sending: boolean;
  /** When set, replying is not possible and this explains why. */
  disabledReason?: string | null;
  error?: string | null;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const canSend = text.trim().length > 0 && !sending && !disabledReason;

  async function send() {
    if (!canSend) return;
    const value = text.trim();
    setText('');
    try {
      await onSend(value);
    } catch {
      setText(value); // keep it so the agent can retry
    }
  }

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 8) },
      ]}>
      {error ? (
        <View style={[styles.notice, { backgroundColor: colors.dangerSoft }]}>
          <Ionicons name="alert-circle" size={16} color={colors.danger} />
          <Text variant="caption" color={colors.danger} style={styles.flex}>
            {error}
          </Text>
        </View>
      ) : null}
      {disabledReason ? (
        <View style={[styles.notice, { backgroundColor: colors.warningSoft }]}>
          <Ionicons name="time-outline" size={16} color={colors.warning} />
          <Text variant="caption" color={colors.warning} style={styles.flex}>
            {disabledReason}
          </Text>
        </View>
      ) : (
        <View style={styles.row}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Escribe un mensaje"
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            multiline
            style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
            accessibilityLabel="Mensaje"
          />
          <Pressable
            onPress={send}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Enviar"
            style={({ pressed }) => [
              styles.send,
              { backgroundColor: canSend ? (pressed ? colors.primaryPressed : colors.primary) : colors.surfaceAlt },
            ]}>
            {sending ? (
              <ActivityIndicator color={colors.onPrimary} size="small" />
            ) : (
              <Ionicons name="send" size={18} color={canSend ? colors.onPrimary : colors.textMuted} />
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 10, paddingTop: 8, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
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
  send: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: radius.md },
  flex: { flex: 1 },
});
