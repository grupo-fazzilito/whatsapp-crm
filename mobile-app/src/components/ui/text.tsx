import { Text as RNText, type TextProps } from 'react-native';

import { fonts, useTheme } from '@/theme';

type Variant = 'title' | 'heading' | 'body' | 'bodyStrong' | 'label' | 'caption';

const sizes: Record<Variant, { fontSize: number; lineHeight: number; fontFamily: string }> = {
  title: { fontSize: 26, lineHeight: 32, fontFamily: fonts.bold },
  heading: { fontSize: 17, lineHeight: 22, fontFamily: fonts.semibold },
  body: { fontSize: 15, lineHeight: 21, fontFamily: fonts.regular },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontFamily: fonts.semibold },
  label: { fontSize: 13, lineHeight: 18, fontFamily: fonts.medium },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: fonts.regular },
};

export function Text({
  variant = 'body',
  muted,
  color,
  style,
  ...props
}: TextProps & { variant?: Variant; muted?: boolean; color?: string }) {
  const { colors } = useTheme();
  return (
    <RNText {...props} style={[sizes[variant], { color: color ?? (muted ? colors.textMuted : colors.text) }, style]} />
  );
}
