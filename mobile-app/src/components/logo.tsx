import { Image } from 'expo-image';

import { useTheme } from '@/theme';

/** Wordmark: white letters on dark, dark letters on light. */
export function Logo({ width = 180 }: { width?: number }) {
  const { dark } = useTheme();
  return (
    <Image
      accessibilityLabel="Whasalia"
      source={dark ? require('@/assets/images/logo-dark.png') : require('@/assets/images/logo-light.png')}
      style={{ width, height: (width * 240) / 758 }}
      contentFit="contain"
    />
  );
}
