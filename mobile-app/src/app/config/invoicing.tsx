import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Row, Section } from '@/components/ui/section';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { downloadAndShare } from '@/lib/download';
import { useTheme } from '@/theme';

// Read only in the app: the plan is bought and managed on the web (Culqi). No prices,
// no amounts, no subscribe / pay / change card / cancel buttons and no links to them.
interface Invoicing {
  plan: { id: string; name: string } | null;
  balance: number;
  next_expiry: { at: string; credits: number; renews?: boolean } | null;
  subscription: {
    tokens: number;
    status: string;
    current_period_end: string | null;
    cancel_at_period_end: boolean;
    overage_limit: number;
    started_at: string;
  } | null;
  overage: { credits?: number; used?: number } | null;
  account: {
    doc_type: string | number | null;
    doc_number: string | null;
    legal_name: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    phone: string | null;
  } | null;
  invoices: {
    id: string;
    created_at: string;
    credits: number;
    period_start: string | null;
    overage_credits: number;
    receipt: { kind: string; number: string | null; status: string } | null;
  }[];
}

const n = (x: number) => x.toLocaleString('es-PE');
const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const month = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' }) : '—';
const DOC: Record<string, string> = { '1': 'DNI', '2': 'RUC', '3': 'CE', '4': 'Pasaporte' };

function statusOf(s: Invoicing['subscription']): string {
  if (!s) return 'Plan gratis';
  if (s.status === 'active' && s.cancel_at_period_end) return 'Se cancela al fin del mes';
  if (s.status === 'active') return 'Activo';
  if (s.status === 'past_due') return 'Pago pendiente';
  if (s.status === 'canceled') return 'Cancelado';
  return s.status;
}

/** Web Ajustes › Facturación, read only (admins): plan status, receipts and billing details. */
export default function InvoicingScreen() {
  const { colors } = useTheme();
  const q = useQuery({ queryKey: ['billing', 'full'], queryFn: () => api<Invoicing>('/api/billing') });
  const [opening, setOpening] = useState<string | null>(null);

  if (q.isPending) return <StateView loading />;
  if (q.isError || !q.data)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No se pudo cargar la facturación"
        action={{ title: 'Reintentar', onPress: () => q.refetch() }}
      />
    );
  const b = q.data;
  const s = b.subscription;
  const a = b.account;

  async function openReceipt(id: string, label: string) {
    setOpening(id);
    try {
      await downloadAndShare(`/api/billing/receipts/${id}/pdf`, { mimeType: 'application/pdf', title: label });
    } catch (e) {
      Alert.alert('No se pudo abrir el comprobante', e instanceof Error ? e.message : '');
    } finally {
      setOpening(null);
    }
  }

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
      <Text muted>Qué plan tienes, cuándo se renueva y tus comprobantes.</Text>

      <Section title="Tu plan">
        <Row label="Plan" value={s ? `${n(s.tokens)} créditos al mes` : (b.plan?.name ?? 'Plan gratis')} />
        <Row
          label="Estado"
          right={
            <Text
              variant="label"
              color={s?.status === 'past_due' ? colors.danger : s ? colors.primary : colors.textMuted}>
              {statusOf(s)}
            </Text>
          }
        />
        <Row label="Créditos disponibles" value={n(b.balance)} />
        <Row
          label="Próximo vencimiento"
          value={b.next_expiry ? `${n(b.next_expiry.credits)} créditos · ${day(b.next_expiry.at)}` : '—'}
        />
        {s ? (
          <>
            <Row label="Suscrito desde" value={day(s.started_at)} />
            <Row
              label={s.cancel_at_period_end || s.status === 'canceled' ? 'El plan termina el' : 'Próxima facturación'}
              value={day(s.current_period_end)}
            />
            <Row label="Límite de créditos adicionales al mes" value={n(s.overage_limit)} last />
          </>
        ) : (
          <Row label="Cuentas" value="1 cuenta por servicio" last />
        )}
      </Section>

      <Section title="Comprobantes">
        {b.invoices.length === 0 ? (
          <Text muted style={styles.pad}>
            Todavía no tienes comprobantes.
          </Text>
        ) : (
          b.invoices.map((inv, i) => {
            const r = inv.receipt;
            const label =
              r?.status === 'accepted' && r.number
                ? `${r.kind === 'factura' ? 'Factura' : 'Boleta'} ${r.number}`
                : null;
            return (
              <View
                key={inv.id}
                style={[
                  styles.invoice,
                  i < b.invoices.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                ]}>
                <View style={styles.flex}>
                  <Text>{day(inv.created_at)}</Text>
                  <Text variant="caption" muted>
                    Mes que paga: {month(inv.period_start ?? inv.created_at)}
                    {inv.overage_credits ? ` · + ${n(inv.overage_credits)} créditos adicionales` : ''}
                  </Text>
                </View>
                {label ? (
                  <Pressable
                    onPress={() => openReceipt(inv.id, label)}
                    disabled={opening === inv.id}
                    accessibilityRole="button"
                    hitSlop={6}>
                    <Text variant="label" color={colors.primary}>
                      {opening === inv.id ? 'Abriendo…' : label}
                    </Text>
                  </Pressable>
                ) : r ? (
                  <Text variant="caption" muted>
                    En proceso
                  </Text>
                ) : null}
              </View>
            );
          })
        )}
      </Section>

      <Section title="Datos de facturación">
        {a ? (
          <>
            <Row
              label="Documento"
              value={[DOC[String(a.doc_type)] ?? a.doc_type, a.doc_number].filter(Boolean).join(' ')}
            />
            <Row label="Nombre o razón social" value={a.legal_name} />
            <Row label="Correo para comprobantes" value={a.email} />
            <Row label="Dirección" value={[a.address, a.city].filter(Boolean).join(', ')} />
            <Row label="Teléfono" value={a.phone} last />
          </>
        ) : (
          <Text muted style={styles.pad}>
            Aún no hay datos de facturación.
          </Text>
        )}
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  pad: { padding: 14 },
  invoice: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
});
