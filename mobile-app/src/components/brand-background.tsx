import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

/**
 * Soft emerald gradient behind the sign-in screens, so the logo stands out
 * instead of sitting on a plain white page. Deep emerald in dark mode, where
 * the logo has white letters.
 */
export function BrandBackground({ children }: { children: ReactNode }) {
  const { dark } = useTheme();
  const stops = dark ? (['#06281d', '#04140f', '#04090a'] as const) : (['#ecfdf5', '#d1fae5', '#a7f3d0'] as const);
  const glow = dark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(255, 255, 255, 0.55)';
  const glow2 = dark ? 'rgba(16, 185, 129, 0.10)' : 'rgba(16, 185, 129, 0.18)';

  return (
    <View style={styles.flex}>
      <LinearGradient colors={stops} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[styles.circle, styles.top, { backgroundColor: glow }]} />
      <View pointerEvents="none" style={[styles.circle, styles.bottom, { backgroundColor: glow2 }]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  circle: { position: 'absolute', borderRadius: 999 },
  top: { width: 340, height: 340, top: -120, right: -110 },
  bottom: { width: 420, height: 420, bottom: -180, left: -150 },
});
