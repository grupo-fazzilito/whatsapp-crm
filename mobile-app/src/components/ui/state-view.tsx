import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Button } from './button';
import { Text } from './text';

/** Centered empty / error / loading state. */
export function StateView({
  icon,
  title,
  message,
  action,
  loading,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title?: string;
  message?: string;
  action?: { title: string; onPress: () => void };
  loading?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      {loading ? (
        <ActivityIndicator color={colors.primary} size="large" />
      ) : icon ? (
        <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name={icon} size={28} color={colors.primary} />
        </View>
      ) : null}
      {title ? (
        <Text variant="heading" style={styles.center}>
          {title}
        </Text>
      ) : null}
      {message ? (
        <Text muted style={styles.center}>
          {message}
        </Text>
      ) : null}
      {action ? <Button title={action.title} variant="secondary" onPress={action.onPress} style={styles.btn} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  icon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  center: { textAlign: 'center' },
  btn: { marginTop: 8, alignSelf: 'center' },
});
