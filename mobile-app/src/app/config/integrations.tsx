import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import {
  INTEGRATION_MODULES,
  MODULE_DESCS,
  MODULE_GROUPS,
  MODULE_NAMES,
  moduleVisible,
  useBusinessIntegrations,
  useToggleModule,
  type IntegrationModule,
} from '@/lib/integrations';
import { radius, useTheme } from '@/theme';

/** Web Ajustes › Integraciones (admins): the modules this business uses, each with its own screen. */
export default function IntegrationsScreen() {
  const { colors } = useTheme();
  const q = useBusinessIntegrations();
  const toggle = useToggleModule();
  const [catalog, setCatalog] = useState(false);

  if (q.isPending) return <StateView loading />;
  if (q.isError || !q.data)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="Algo salió mal. Inténtalo de nuevo."
        action={{ title: 'Reintentar', onPress: () => q.refetch() }}
      />
    );
  const { modules, in_use } = q.data;
  const visible = INTEGRATION_MODULES.filter((m) => moduleVisible(m, modules, in_use));

  function setModule(m: IntegrationModule, enabled: boolean) {
    const go = () => toggle.mutate({ module: m, enabled }, { onError: () => Alert.alert('No se pudo guardar') });
    if (!enabled && in_use[m])
      Alert.alert(MODULE_NAMES[m], 'Se ocultará de esta página. La conexión no se borra.', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Ocultar', onPress: go },
      ]);
    else go();
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching}
            onRefresh={() => void q.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }>
        <Text muted>Las integraciones activas de tu negocio.</Text>
        <Button title="Nueva integración" variant="secondary" onPress={() => setCatalog(true)} />
        {visible.length === 0 ? (
          <View style={[styles.empty, { borderColor: colors.border }]}>
            <Text variant="heading" style={styles.center}>
              Aún no tienes integraciones activas
            </Text>
            <Text muted style={styles.center}>
              Conecta tu tienda, tu ERP, tu agenda o tus sistemas con Whasalia.
            </Text>
          </View>
        ) : (
          visible.map((m) => (
            <Pressable
              key={m}
              onPress={() => router.push({ pathname: '/config/integration/[module]', params: { module: m } })}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.card,
                { backgroundColor: pressed ? colors.surfaceAlt : colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.flex}>
                <View style={styles.row}>
                  <Text variant="bodyStrong">{MODULE_NAMES[m]}</Text>
                  {in_use[m] ? (
                    <Text variant="caption" color={colors.primary}>
                      · Conectada
                    </Text>
                  ) : null}
                </View>
                <Text variant="caption" muted>
                  {MODULE_DESCS[m]}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))
        )}
      </ScrollView>

      <Sheet visible={catalog} onClose={() => setCatalog(false)} title="Nueva integración">
        <Text muted style={styles.intro}>
          Activa las que usas: cada una agrega su configuración en esta página. Desactivarla solo la oculta, no borra la
          conexión.
        </Text>
        {MODULE_GROUPS.map((g) => (
          <View key={g.id} style={styles.group}>
            <Text variant="caption" muted style={styles.groupTitle}>
              {g.label.toUpperCase()}
            </Text>
            {g.modules.map((m) => (
              <View key={m} style={[styles.option, { borderColor: colors.border }]}>
                <View style={styles.flex}>
                  <Text variant="label">
                    {MODULE_NAMES[m]}
                    {in_use[m] ? ' · Conectada' : ''}
                  </Text>
                  <Text variant="caption" muted>
                    {MODULE_DESCS[m]}
                  </Text>
                </View>
                <Switch
                  value={moduleVisible(m, modules, in_use)}
                  onValueChange={(v) => setModule(m, v)}
                  disabled={toggle.isPending}
                  trackColor={{ true: colors.primary }}
                  accessibilityLabel={MODULE_NAMES[m]}
                />
              </View>
            ))}
          </View>
        ))}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.lg, padding: 24, gap: 8 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.xl,
    padding: 14,
  },
  intro: { paddingHorizontal: 12, paddingBottom: 8 },
  group: { paddingHorizontal: 8, paddingBottom: 12, gap: 8 },
  groupTitle: { paddingHorizontal: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: radius.md, padding: 12 },
});
