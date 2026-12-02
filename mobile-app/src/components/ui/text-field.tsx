import { useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { fonts, radius, useTheme } from '@/theme';

import { Text } from './text';

export type TextInputRef = ComponentRef<typeof TextInput>;

export function TextField({
  label,
  right,
  style,
  onFocus,
  onBlur,
  ref,
  ...props
}: TextInputProps & { label: string; right?: React.ReactNode; ref?: Ref<TextInputRef> }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text variant="label" muted>
        {label}
      </Text>
      <View
        style={[
          styles.box,
          { backgroundColor: colors.surface, borderColor: focused ? colors.primary : colors.border },
        ]}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          style={[styles.input, { color: colors.text }, style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  input: { flex: 1, fontSize: 15, fontFamily: fonts.regular, paddingVertical: 12 },
});
