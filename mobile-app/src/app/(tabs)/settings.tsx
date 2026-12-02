import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { useMe } from '@/lib/queries';
import { useSession } from '@/providers/session';
import { radius, useTheme } from '@/theme';

const ROLE: Record<string, string> = { owner: 'Dueño', admin: 'Administrador', agent: 'Agente' };

function Row({
  icon,
  label,
  value,
  onPress,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  const color = danger ? colors.danger : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceAlt : 'transparent' }]}>
      <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.textMuted} />
      <Text color={color} style={styles.flex}>
        {label}
      </Text>
      {value ? (
        <Text variant="label" muted numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      ) : null}
      {onPress && !danger ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const { colors } = useTheme();
  const { user, workspace, role, memberships, signOut } = useSession();
  const me = useMe();
  const name = me.data?.profile?.full_name || user?.name || user?.email || '';

  function confirmSignOut() {
    Alert.alert('Cerrar sesión', '¿Quieres cerrar sesión en este dispositivo?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: signOut },
    ]);
  }

  const card = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }];

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <View style={[card, styles.profile]}>
        <Avatar name={name} uri={me.data?.profile?.avatar_url} size={56} />
        <View style={styles.flex}>
          <Text variant="heading" numberOfLines={1}>
            {name}
          </Text>
          <Text variant="label" muted numberOfLines={1}>
            {user?.email}
          </Text>
        </View>
      </View>

      <Text variant="label" muted style={styles.section}>
        NEGOCIO
      </Text>
      <View style={card}>
        <Row icon="storefront-outline" label={workspace?.name ?? ''} value={role ? ROLE[role] : undefined} />
        {memberships.length > 1 ? (
          <>
            <View style={[styles.sep, { backgroundColor: colors.border }]} />
            <Row icon="swap-horizontal" label="Cambiar de negocio" onPress={() => router.push('/select-workspace')} />
          </>
        ) : null}
      </View>

      <View style={card}>
        <Row icon="log-out-outline" label="Cerrar sesión" onPress={confirmSignOut} danger />
      </View>

      <Text variant="caption" muted style={styles.version}>
        Whasalia {Constants.expoConfig?.version ?? ''}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12 },
  card: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  section: { marginTop: 8, marginLeft: 4, letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 52 },
  value: { maxWidth: 140 },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 48 },
  version: { textAlign: 'center', marginTop: 12 },
});
