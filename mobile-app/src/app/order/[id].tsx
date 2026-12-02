import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Row, Section } from '@/components/ui/section';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { absoluteUrl, ApiError, authCookieHeader, isOwnUrl } from '@/lib/api';
import { clockTime, dayLabel } from '@/lib/format';
import { FULFILLMENT_LABELS, money, ORDER_STATUS_COLORS, ORDER_STATUS_LABELS, PAYMENT_LABELS } from '@/lib/labels';
import { useConversations, useOrder, useOrderPaid, useOrderStatus } from '@/lib/queries';
import type { OrderStatus } from '@/lib/types';
import { fonts, radius, useTheme } from '@/theme';

// Statuses an agent can move an order to (POST /api/orders/[id]/status; not back to "pending").
const NEXT: OrderStatus[] = ['confirmed', 'preparing', 'ready', 'shipped', 'delivered', 'cancelled'];

function fail(err: unknown) {
  const code = err instanceof ApiError ? err.message : '';
  const msg =
    code === 'closed'
      ? 'Este pedido ya fue entregado o cancelado.'
      : code.startsWith('out_of_stock:')
        ? `No hay stock de ${code.slice('out_of_stock:'.length)}.`
        : code || 'Revisa tu conexión e inténtalo de nuevo.';
  Alert.alert('No se pudo actualizar el pedido', msg);
}

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const order = useOrder(id);
  const conversations = useConversations();
  const setStatus = useOrderStatus(id);
  const markPaid = useOrderPaid(id);
  const [sheet, setSheet] = useState(false);
  const [cookie, setCookie] = useState('');

  useEffect(() => {
    authCookieHeader().then(setCookie);
  }, []);

  if (order.isPending) return <StateView loading />;
  if (order.isError || !order.data)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No pudimos cargar el pedido"
        action={{ title: 'Reintentar', onPress: () => order.refetch() }}
      />
    );

  const o = order.data;
  const closed = o.status === 'delivered' || o.status === 'cancelled';
  const color = ORDER_STATUS_COLORS[o.status] ?? colors.textMuted;
  const name = o.customer_name || o.contact?.name || 'Cliente';
  const phone = o.customer_phone || o.contact?.phone;
  const hasConversation = !!o.conversation_id && conversations.data?.some((c) => c.id === o.conversation_id);
  const proof = o.payment_proof_url ? absoluteUrl(o.payment_proof_url) : null;

  function changeStatus(s: OrderStatus) {
    setSheet(false);
    const go = () => setStatus.mutate({ status: s }, { onError: fail });
    if (s === 'cancelled') {
      Alert.alert('¿Cancelar el pedido?', 'El cliente puede recibir un aviso, según tus ajustes de pedidos.', [
        { text: 'No', style: 'cancel' },
        { text: 'Sí, cancelar', style: 'destructive', onPress: go },
      ]);
    } else go();
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: `Pedido #${o.number}` }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <View style={[styles.status, { backgroundColor: `${color}22` }]}>
            <Text variant="label" color={color} style={styles.bold}>
              {ORDER_STATUS_LABELS[o.status] ?? o.status}
            </Text>
          </View>
          <Text variant="title">{money(o.total, o.currency)}</Text>
          <Text muted>
            {PAYMENT_LABELS[o.payment_status] ?? o.payment_status}
            {o.payment_method_name ? ` · ${o.payment_method_name}` : ''}
          </Text>
          <Text variant="caption" muted>
            {dayLabel(o.created_at)}, {clockTime(o.created_at)}
          </Text>
        </View>

        <View style={styles.actions}>
          {!closed ? (
            <Button
              title="Cambiar estado"
              style={styles.flex}
              onPress={() => setSheet(true)}
              loading={setStatus.isPending}
            />
          ) : null}
          {o.payment_status !== 'paid' && o.payment_status !== 'refunded' && o.status !== 'cancelled' ? (
            <Button
              title="Marcar pagado"
              variant="secondary"
              style={styles.flex}
              loading={markPaid.isPending}
              onPress={() =>
                Alert.alert('¿Marcar como pagado?', 'Confirma que ya recibiste el pago de este pedido.', [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Sí, pagado', onPress: () => markPaid.mutate(undefined, { onError: fail }) },
                ])
              }
            />
          ) : null}
        </View>

        <Section title="Cliente">
          <Row icon="person-outline" label="Nombre" value={name} />
          {phone ? <Row icon="call-outline" label="Teléfono" value={phone} /> : null}
          <Row icon="bicycle-outline" label="Entrega" value={FULFILLMENT_LABELS[o.fulfillment] ?? o.fulfillment} />
          {o.address ? (
            <Row
              icon="location-outline"
              label="Dirección"
              value={o.address_reference ? `${o.address} (${o.address_reference})` : o.address}
            />
          ) : null}
          {o.notes ? <Row icon="chatbox-ellipses-outline" label="Notas" value={o.notes} /> : null}
          {hasConversation ? (
            <Row
              icon="chatbubbles-outline"
              label="Ver conversación"
              onPress={() => router.push({ pathname: '/conversation/[id]', params: { id: o.conversation_id! } })}
              last
            />
          ) : null}
        </Section>

        <Section title="Productos">
          {o.items.map((it, i) => (
            <View
              key={it.id}
              style={[
                styles.item,
                i < o.items.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                },
              ]}>
              <Text variant="bodyStrong" style={styles.qty}>
                {it.quantity}×
              </Text>
              <View style={styles.flex}>
                <Text>{it.name}</Text>
                {it.variant_name ? (
                  <Text variant="caption" muted>
                    {it.variant_name}
                  </Text>
                ) : null}
                {it.notes ? (
                  <Text variant="caption" muted>
                    {it.notes}
                  </Text>
                ) : null}
              </View>
              <Text>{money(it.total, o.currency)}</Text>
            </View>
          ))}
          <View style={[styles.totals, { borderTopColor: colors.border }]}>
            <Total label="Subtotal" value={money(o.subtotal, o.currency)} />
            {o.delivery_fee ? <Total label="Delivery" value={money(o.delivery_fee, o.currency)} /> : null}
            {o.fees_total ? <Total label="Cargos" value={money(o.fees_total, o.currency)} /> : null}
            {o.discount ? <Total label="Descuento" value={`− ${money(o.discount, o.currency)}`} /> : null}
            <Total label="Total" value={money(o.total, o.currency)} strong />
          </View>
        </Section>

        {proof ? (
          <Section title="Comprobante de pago">
            <Pressable accessibilityRole="image" accessibilityLabel="Comprobante de pago">
              <Image
                source={{ uri: proof, headers: isOwnUrl(o.payment_proof_url!) && cookie ? { cookie } : undefined }}
                style={styles.proof}
                contentFit="contain"
              />
            </Pressable>
          </Section>
        ) : null}

        {o.events.length ? (
          <Section title="Historial">
            {o.events.slice(0, 10).map((e, i, all) => (
              <View
                key={e.id}
                style={[
                  styles.event,
                  i < all.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                ]}>
                <Ionicons name="time-outline" size={16} color={colors.textMuted} />
                <Text variant="label" style={styles.flex}>
                  {eventLabel(e.type, e.to_value)}
                  {e.note && e.type !== 'created' ? ` · ${e.note}` : ''}
                </Text>
                <Text variant="caption" muted>
                  {dayLabel(e.created_at)} {clockTime(e.created_at)}
                </Text>
              </View>
            ))}
          </Section>
        ) : null}
      </ScrollView>

      <Sheet visible={sheet} onClose={() => setSheet(false)} title="Cambiar estado">
        {NEXT.map((s) => (
          <SheetOption
            key={s}
            label={ORDER_STATUS_LABELS[s]}
            danger={s === 'cancelled'}
            icon={<View style={[styles.dot, { backgroundColor: ORDER_STATUS_COLORS[s] }]} />}
            selected={o.status === s}
            onPress={() => changeStatus(s)}
          />
        ))}
      </Sheet>
    </View>
  );
}

function eventLabel(type: string, to: string | null): string {
  if (type === 'status' && to) return ORDER_STATUS_LABELS[to as OrderStatus] ?? to;
  if (type === 'payment' && to) return PAYMENT_LABELS[to as keyof typeof PAYMENT_LABELS] ?? to;
  if (type === 'created') return 'Pedido creado';
  if (type === 'notified') return 'Cliente avisado';
  return to ? `${type}: ${to}` : type;
}

function Total({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.totalRow}>
      <Text variant={strong ? 'bodyStrong' : 'body'} muted={!strong} style={styles.flex}>
        {label}
      </Text>
      <Text variant={strong ? 'bodyStrong' : 'body'}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 20, paddingBottom: 48 },
  hero: { alignItems: 'center', gap: 4 },
  status: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill, marginBottom: 4 },
  bold: { fontFamily: fonts.semibold },
  actions: { flexDirection: 'row', gap: 10 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  qty: { minWidth: 28 },
  totals: { borderTopWidth: StyleSheet.hairlineWidth, padding: 14, gap: 6 },
  totalRow: { flexDirection: 'row', alignItems: 'center' },
  proof: { width: '100%', height: 320 },
  event: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
