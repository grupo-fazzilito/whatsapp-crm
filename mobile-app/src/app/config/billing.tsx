import { useQuery } from '@tanstack/react-query';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Row, Section } from '@/components/ui/section';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useTheme } from '@/theme';

// Read-only in the app: no prices, plans or payment (subscriptions are sold on the web only).
interface Billing {
  plan: { id: string; name: string } | null;
  balance: number;
  next_expiry: { at: string; credits: number; renews: boolean } | null;
  settings: { action_costs: Record<string, number>; enforce?: boolean; low_credit_threshold?: number };
  account: {
    doc_type: string | null;
    doc_number: string | null;
    legal_name: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    phone: string | null;
  } | null;
  ledger: {
    id: string;
    kind: string;
    credits: number;
    action: string | null;
    note: string | null;
    created_at: string;
  }[];
  usage_month: Record<string, number>;
}

const ACTIONS: Record<string, string> = {
  reply: 'Respuesta del agente de IA',
  followup: 'Seguimiento con IA',
  summary: 'Resumen de conversación',
  suggest: 'Respuesta sugerida',
  transcription: 'Transcripción de audio',
  vision: 'Lectura de imagen o PDF',
  comment_reply: 'Comentario respondido automáticamente',
  playground: 'Mensaje de prueba de un agente',
  reminder: 'Recordatorio de cita enviado',
  social_caption: 'Texto de publicación escrito con IA',
  crm_action: 'Acción de la IA en el CRM',
  call_minute: 'Minuto de llamada atendida por la IA',
  mcp_reply: 'Mensaje enviado desde el conector MCP',
  api_reply: 'Mensaje enviado por la API',
};
const KINDS: Record<string, string> = {
  purchase: 'Compra',
  welcome: 'Bienvenida',
  grant: 'Regalo',
  usage: 'Uso',
  expiry: 'Vencimiento',
  reversal: 'Reversión',
  adjustment: 'Ajuste',
  overage: 'Créditos adicionales',
  subscription: 'Plan mensual',
};

const n = (x: number) => x.toLocaleString('es-PE');
const day = (iso: string) =>
  new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' });

/** Web Ajustes › Tokens, read only (admins): balance, usage, costs per action and movements. */
export default function BillingScreen() {
  const { colors } = useTheme();
  const q = useQuery({ queryKey: ['billing', 'full'], queryFn: () => api<Billing>('/api/billing') });

  if (q.isPending) return <StateView loading />;
  if (q.isError || !q.data)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No se pudieron cargar los tokens"
        action={{ title: 'Reintentar', onPress: () => q.refetch() }}
      />
    );
  const b = q.data;
  const replyCost = b.settings.action_costs?.reply || 1;
  const low = b.settings.low_credit_threshold != null && b.balance <= b.settings.low_credit_threshold;
  const usage = Object.entries(b.usage_month ?? {})
    .filter(([, v]) => v > 0)
    .sort((a, z) => z[1] - a[1]);

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={q.isRefetching}
          onRefresh={() => void q.refetch()}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }>
      <Text muted>
        Tus agentes de IA y las respuestas a comentarios gastan créditos. El plan mensual te da créditos nuevos cada
        mes.
      </Text>

      <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text variant="caption" muted>
          Tokens disponibles
        </Text>
        <Text variant="title" color={b.balance <= 0 ? colors.danger : colors.text}>
          {n(b.balance)}
        </Text>
        <Text variant="caption" muted>
          ≈ {n(Math.floor(Math.max(0, b.balance) / replyCost))} respuestas de IA
        </Text>
        <Text variant="caption" muted>
          {b.next_expiry
            ? b.next_expiry.renews
              ? `${n(b.next_expiry.credits)} créditos se renuevan el ${day(b.next_expiry.at)}`
              : `${n(b.next_expiry.credits)} créditos vencen el ${day(b.next_expiry.at)}`
            : 'Sin tokens por vencer'}
        </Text>
        {b.settings.enforce === false ? (
          <Text variant="caption" color={colors.primary}>
            La plataforma aún no cobra tokens: tus agentes responden sin descontar.
          </Text>
        ) : b.balance <= 0 ? (
          <Text variant="caption" color={colors.danger}>
            Tus agentes de IA están en pausa por falta de tokens. Los mensajes llegan a la bandeja para tu equipo.
          </Text>
        ) : low ? (
          <Text variant="caption" color={colors.danger}>
            Te quedan pocos tokens.
          </Text>
        ) : null}
        {b.plan?.name ? (
          <Text variant="caption" muted>
            Plan: {b.plan.name}
          </Text>
        ) : null}
      </View>

      <Section title="Consumo de este mes">
        {usage.length === 0 ? (
          <Text muted style={styles.pad}>
            Sin movimientos.
          </Text>
        ) : (
          usage.map(([k, v], i) => (
            <Row
              key={k}
              label={ACTIONS[k] ?? k}
              right={<Text variant="label">{n(v)}</Text>}
              last={i === usage.length - 1}
            />
          ))
        )}
      </Section>

      <Section title="Cuánto cuesta cada acción">
        {Object.entries(b.settings.action_costs ?? {}).map(([k, v], i, all) => (
          <Row
            key={k}
            label={ACTIONS[k] ?? k}
            right={
              <Text variant="label" muted>
                {v} crédito(s)
              </Text>
            }
            last={i === all.length - 1}
          />
        ))}
      </Section>

      <Section title="Movimientos">
        {b.ledger.length === 0 ? (
          <Text muted style={styles.pad}>
            Sin movimientos.
          </Text>
        ) : (
          b.ledger.map((l, i) => (
            <Row
              key={l.id}
              label={`${KINDS[l.kind] ?? l.kind}${l.action ? ` · ${ACTIONS[l.action] ?? l.action}` : ''}`}
              value={day(l.created_at)}
              right={
                <Text variant="label" color={l.credits >= 0 ? colors.primary : colors.text}>
                  {l.credits > 0 ? '+' : ''}
                  {n(l.credits)}
                </Text>
              }
              last={i === b.ledger.length - 1}
            />
          ))
        )}
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  hero: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, padding: 16, gap: 4 },
  pad: { padding: 14 },
});
