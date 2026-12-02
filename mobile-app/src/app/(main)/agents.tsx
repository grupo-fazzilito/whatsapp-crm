import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Switch, View } from 'react-native';

import { SectionTabs } from '@/components/section-tabs';
import { Avatar } from '@/components/ui/avatar';
import { Fab } from '@/components/ui/fab';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { agentFromTemplate, templatesFor, type AgentTemplate } from '@/lib/agents';
import { ApiError } from '@/lib/api';
import { useAgents, useToggleAgent } from '@/lib/queries';
import { useCreateAgent } from '@/lib/settings-queries';
import type { AiAgent } from '@/lib/types';
import { useSession } from '@/providers/session';
import { radius, useTheme } from '@/theme';

/** Web /agents: list, on / off, create from a template (admins); tap to open the agent. */
export default function AgentsScreen() {
  const { colors } = useTheme();
  const { can, workspace, modules } = useSession();
  const canEdit = can('admin');
  const { data, isPending, isError, refetch, isRefetching } = useAgents();
  const toggle = useToggleAgent();
  const create = useCreateAgent();
  const [picking, setPicking] = useState(false);
  const templates = templatesFor(workspace?.industry, modules);

  function createFrom(t: AgentTemplate) {
    setPicking(false);
    create.mutate(agentFromTemplate(t, modules), {
      onSuccess: (r) => router.push({ pathname: '/agent/[id]', params: { id: r.agent.id, tab: 'training' } }),
      onError: (e) =>
        Alert.alert('No se pudo crear el agente', e instanceof ApiError ? e.message : 'Revisa tu conexión.'),
    });
  }

  if (isPending) return <StateView loading />;
  if (isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No pudimos cargar los agentes"
        action={{ title: 'Reintentar', onPress: () => refetch() }}
      />
    );

  function onToggle(a: AiAgent, enabled: boolean) {
    toggle.mutate(
      { id: a.id, enabled },
      {
        onError: (err) =>
          Alert.alert(
            'No se pudo cambiar',
            err instanceof ApiError && err.status === 403
              ? 'Solo un administrador puede encender o apagar agentes.'
              : 'Revisa tu conexión e inténtalo de nuevo.',
          ),
      },
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <SectionTabs screen="agents" />
      <FlatList
        data={data}
        keyExtractor={(a) => a.id}
        contentContainerStyle={data?.length ? styles.list : styles.flexGrow}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <Text variant="caption" muted style={styles.hint}>
            {canEdit
              ? 'Un agente apagado deja de responder en todos sus canales. Tócalo para entrenarlo, probarlo y configurarlo.'
              : 'Solo un administrador puede crear, encender o configurar agentes.'}
          </Text>
        }
        ListEmptyComponent={
          <StateView
            icon="sparkles-outline"
            title="Aún no tienes agentes IA"
            message={
              canEdit
                ? 'Crea tu primer agente para que responda a tus clientes.'
                : 'Un administrador puede crear el primero.'
            }
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/agent/[id]', params: { id: item.id } })}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: pressed ? colors.surfaceAlt : colors.surface, borderColor: colors.border },
            ]}>
            <Avatar name={item.name} uri={item.avatar_url} size={44} />
            <View style={styles.flex}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {item.name}
              </Text>
              <View style={styles.state}>
                <Ionicons
                  name={item.enabled ? 'radio-button-on' : 'radio-button-off'}
                  size={12}
                  color={item.enabled ? colors.primary : colors.textMuted}
                />
                <Text variant="caption" color={item.enabled ? colors.primary : colors.textMuted}>
                  {item.enabled ? 'Encendido' : 'Apagado'}
                </Text>
              </View>
              {item.description ? (
                <Text variant="caption" muted numberOfLines={2}>
                  {item.description}
                </Text>
              ) : null}
            </View>
            <Switch
              value={item.enabled}
              disabled={!canEdit}
              onValueChange={(v) => onToggle(item, v)}
              trackColor={{ true: colors.primary }}
              accessibilityLabel={`${item.name}: ${item.enabled ? 'encendido' : 'apagado'}`}
            />
          </Pressable>
        )}
      />
      {canEdit ? <Fab icon="add" label="Nuevo agente" onPress={() => setPicking(true)} /> : null}
      <Sheet visible={picking} onClose={() => setPicking(false)} title="Nuevo agente">
        {templates.map((t) => (
          <SheetOption
            key={t.key}
            label={t.name}
            description={t.description || 'Empieza desde cero.'}
            onPress={() => createFrom(t)}
          />
        ))}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexGrow: { flexGrow: 1 },
  list: { padding: 16, gap: 10, paddingBottom: 96 },
  hint: { paddingHorizontal: 4, paddingBottom: 6 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  state: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
});
