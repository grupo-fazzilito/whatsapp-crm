import { Pressable, StyleSheet, View } from 'react-native';

import { radius, useTheme } from '@/theme';

import { Text } from './text';

/** Two to four mutually exclusive options (iOS-style segmented control). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: colors.surfaceAlt }]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.item, active && { backgroundColor: colors.surface }]}>
            <Text variant="label" color={active ? colors.text : colors.textMuted} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', padding: 3, borderRadius: radius.lg },
  item: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: radius.md },
});
