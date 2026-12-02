import { useColorScheme } from 'react-native';

import { palette, type Palette } from './colors';

export { brand, palette, type Palette } from './colors';

/** Inter, same family as the web (loaded in the root layout). */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/** Web radius is 0.625rem (10 px). */
export const radius = { sm: 6, md: 8, lg: 10, xl: 14, pill: 999 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export function useTheme(): { colors: Palette; dark: boolean } {
  const dark = useColorScheme() === 'dark';
  return { colors: dark ? palette.dark : palette.light, dark };
}
