import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeaderActions } from '@/components/header-actions';
import { Text } from '@/components/ui/text';
import { fonts, radius, useTheme } from '@/theme';

type HeaderOptions = {
  title?: string;
  headerTitle?: string | ((props: { children: string; tintColor?: string }) => ReactNode);
  headerRight?: (props: { tintColor?: string; canGoBack: boolean }) => ReactNode;
};

/**
 * The web's top bar on a phone (../src/components/layout/header.tsx), on every
 * screen: menu button and page title on the left; help, notifications,
 * light / dark and the account on the right. Screens opened from another
 * show a back arrow in place of the menu button.
 */
export function AppHeader({
  options,
  routeName,
  onMenu,
  onBack,
}: {
  options: HeaderOptions;
  routeName: string;
  onMenu?: () => void;
  onBack?: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const title = options.title ?? routeName;
  const custom =
    typeof options.headerTitle === 'function' ? options.headerTitle({ children: title, tintColor: colors.text }) : null;
  const text = typeof options.headerTitle === 'string' ? options.headerTitle : title;
  const right = options.headerRight?.({ tintColor: colors.text, canGoBack: !!onBack });

  return (
    <View
      style={[
        styles.wrap,
        { paddingTop: insets.top, backgroundColor: colors.background, borderBottomColor: colors.border },
      ]}>
      <View style={styles.bar}>
        <View style={styles.left}>
          {onBack || onMenu ? (
            <Pressable
              onPress={onBack ?? onMenu}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={onBack ? 'Volver' : 'Abrir menú'}
              style={({ pressed }) => [styles.menu, pressed && { backgroundColor: colors.surfaceAlt }]}>
              <Ionicons name={onBack ? 'chevron-back' : 'menu'} size={22} color={colors.textMuted} />
            </Pressable>
          ) : null}
          {custom ? (
            <View style={styles.custom}>{custom}</View>
          ) : (
            <Text numberOfLines={1} style={[styles.title, { color: colors.text }]} accessibilityRole="header">
              {text}
            </Text>
          )}
        </View>
        <View style={styles.right}>
          {right}
          <HeaderActions compact={!!right} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderBottomWidth: StyleSheet.hairlineWidth },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  left: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  menu: {
    width: 40,
    height: 40,
    marginLeft: -8,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  custom: { flex: 1, minWidth: 0 },
  title: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 16 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
