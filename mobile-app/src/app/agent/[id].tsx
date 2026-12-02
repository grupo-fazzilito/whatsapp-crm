import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgentSettings } from '@/components/agents/agent-settings';
import { AgentTest } from '@/components/agents/agent-test';
import { AgentTraining } from '@/components/agents/agent-training';
import { Segmented } from '@/components/ui/segmented';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { useAgent } from '@/lib/settings-queries';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

type Tab = 'training' | 'test' | 'settings';

/** Web /agents/[id]: Entrenamiento, Probar (admins) and Configuración. */
export default function AgentScreen() {
  const { colors } = useTheme();
  const { id, tab: initial } = useLocalSearchParams<{ id: string; tab?: Tab }>();
  const isAdmin = useSession().can('admin');
  const q = useAgent(id);
  const [tab, setTab] = useState<Tab>(initial === 'settings' || (initial === 'test' && isAdmin) ? initial : 'training');

  if (q.isPending) return <StateView loading />;
  if (q.isError || !q.data)
    return (
      <StateView
        icon="sparkles-outline"
        title="No encontramos este agente"
        action={{ title: 'Reintentar', onPress: () => q.refetch() }}
      />
    );
  const agent = q.data.agent;

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: agent.name }} />
      <View style={styles.tabs}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'training', label: 'Entrenamiento' },
            ...(isAdmin ? [{ value: 'test' as const, label: 'Probar' }] : []),
            { value: 'settings', label: 'Configuración' },
          ]}
        />
        {!agent.enabled ? (
          <Text variant="caption" color={colors.danger}>
            Desactivado: no responde a clientes.
          </Text>
        ) : null}
      </View>
      {tab === 'training' ? (
        <AgentTraining key={agent.updated_at ?? 't'} agent={agent} readOnly={!isAdmin} />
      ) : tab === 'test' && isAdmin ? (
        <AgentTest agent={agent} />
      ) : (
        <AgentSettings key={agent.updated_at ?? 's'} agent={agent} readOnly={!isAdmin} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabs: { paddingHorizontal: 16, paddingTop: 12, gap: 6 },
});
