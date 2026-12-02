import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/theme';

type HeaderOptions = {
  title?: string;
  headerTitle?: string | ((props: { children: string; tintColor?: string }) => ReactNode);
  headerRight?: (props: { tintColor?: string; canGoBack: boolean }) => ReactNode;
};

/**
 * The app's one header, on every screen: menu (or back) on the left, the
 * Whasalia logo centered, the screen's actions on the right, and the page
 * title below, always on the left in the same place.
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
        { paddingTop: insets.top, backgroundColor: colors.surface, borderBottomColor: colors.border },
      ]}>
      <View style={styles.bar}>
        <View pointerEvents="none" style={styles.logo}>
          <Logo width={118} />
        </View>
        {onBack ? (
          <Pressable
            onPress={onBack}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Volver"
            style={styles.btn}>
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </Pressable>
        ) : onMenu ? (
          <Pressable
            onPress={onMenu}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Abrir menú"
            style={styles.btn}>
            <Ionicons name="menu" size={26} color={colors.text} />
          </Pressable>
        ) : (
          <View style={styles.btn} />
        )}
        <View style={styles.right}>{right}</View>
      </View>
      {custom ? (
        <View style={styles.titleRow}>{custom}</View>
      ) : text ? (
        <Text variant="title" numberOfLines={1} style={[styles.titleRow, styles.titleText]}>
          {text}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderBottomWidth: StyleSheet.hairlineWidth },
  bar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  logo: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  btn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  right: { minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 8 },
  titleText: { fontSize: 22, lineHeight: 28 },
  titleRow: { paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center' },
});
