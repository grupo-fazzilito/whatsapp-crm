import { Stack, useLocalSearchParams } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { ApiKeysPanel } from '@/components/integrations/api-keys-panel';
import { CalendlyPanel, GcalPanel } from '@/components/integrations/calendar-panels';
import { ProviderPanel } from '@/components/integrations/provider-panel';
import { WebhooksPanel } from '@/components/integrations/webhooks-panel';
import { StateView } from '@/components/ui/state-view';
import {
  INTEGRATION_MODULES,
  MODULE_NAMES,
  PROVIDERS,
  useBusinessIntegrations,
  type BusinessProvider,
  type IntegrationModule,
} from '@/lib/integrations';
import { useTheme } from '@/theme';

/** One integration of Ajustes › Integraciones (admins). */
export default function IntegrationScreen() {
  const { colors } = useTheme();
  const { module } = useLocalSearchParams<{ module: string }>();
  const q = useBusinessIntegrations();

  if (!(INTEGRATION_MODULES as readonly string[]).includes(module))
    return <StateView icon="alert-circle-outline" title="Esta integración no existe" />;
  const m = module as IntegrationModule;
  const provider = (PROVIDERS as string[]).includes(m) ? (m as BusinessProvider) : null;
  if (provider && q.isPending) return <StateView loading />;
  const integration = provider ? (q.data?.integrations.find((i) => i.provider === provider) ?? null) : null;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={q.isRefetching}
          onRefresh={() => void q.refetch()}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }>
      <Stack.Screen options={{ title: MODULE_NAMES[m] }} />
      {provider ? (
        <ProviderPanel
          key={`${provider}-${integration?.status ?? 'none'}`}
          provider={provider}
          integration={integration}
        />
      ) : m === 'api_keys' ? (
        <ApiKeysPanel />
      ) : m === 'webhooks' ? (
        <WebhooksPanel />
      ) : m === 'google_calendar' ? (
        <GcalPanel />
      ) : (
        <CalendlyPanel />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ content: { padding: 16, gap: 12, paddingBottom: 48 } });
