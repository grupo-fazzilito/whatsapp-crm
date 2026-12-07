import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useSession } from '@/providers/session';
import { radius, useTheme } from '@/theme';

const ROLE: Record<string, string> = { owner: 'Propietario', admin: 'Administrador', agent: 'Agente' };

export default function SelectWorkspaceScreen() {
  const { colors } = useTheme();
  const { memberships, workspace, status, selectWorkspace, signOut } = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const switching = status === 'ready';

  async function pick(id: string) {
    if (busy) return;
    if (id === workspace?.id) {
      router.back();
      return;
    }
    setBusy(id);
    setError(null);
    try {
      await selectWorkspace(id);
      if (switching) router.dismissTo('/');
    } catch {
      setError('No pudimos cambiar de negocio. Inténtalo de nuevo.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <SafeAreaView
      style={[styles.flex, { backgroundColor: colors.background }]}
      edges={switching ? ['bottom'] : undefined}>
      <FlatList
        data={memberships}
        keyExtractor={(m) => m.workspace.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          switching ? undefined : (
            <View style={styles.header}>
              <Text variant="title">Elige tu negocio</Text>
              <Text muted>Tienes acceso a varios negocios. Puedes cambiar después en Ajustes.</Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const active = item.workspace.id === workspace?.id;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => pick(item.workspace.id)}
              style={({ pressed }) => [
                styles.row,
                {
                  backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}>
              <Avatar name={item.workspace.name} uri={item.workspace.logo_url} size={42} />
              <View style={styles.flex}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {item.workspace.name}
                </Text>
                <Text variant="caption" muted>
                  {ROLE[item.role] ?? item.role}
                </Text>
              </View>
              {busy === item.workspace.id ? (
                <ActivityIndicator color={colors.primary} />
              ) : active ? (
                <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
              ) : (
                <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
              )}
            </Pressable>
          );
        }}
        ListFooterComponent={
          <View style={styles.footer}>
            {error ? (
              <Text variant="label" color={colors.danger}>
                {error}
              </Text>
            ) : null}
            {switching ? null : <Button title="Cerrar sesión" variant="ghost" onPress={signOut} />}
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 20, gap: 10 },
  header: { gap: 6, marginBottom: 14, marginTop: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  footer: { marginTop: 16, gap: 12 },
});
