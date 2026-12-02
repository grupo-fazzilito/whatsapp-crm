import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { initials } from '@/lib/format';
import { fonts, useTheme } from '@/theme';

import { Text } from './text';

export function Avatar({
  name,
  uri,
  size = 44,
}: {
  name: string | null | undefined;
  uri?: string | null;
  size?: number;
}) {
  const { colors } = useTheme();
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri }} style={[box, { backgroundColor: colors.surfaceAlt }]} contentFit="cover" />;
  return (
    <View style={[styles.center, box, { backgroundColor: colors.primarySoftStrong }]}>
      <Text
        style={{ fontFamily: fonts.semibold, fontSize: size * 0.36, lineHeight: size * 0.44 }}
        color={colors.primary}>
        {initials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
