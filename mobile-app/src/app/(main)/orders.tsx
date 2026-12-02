import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { listTime } from '@/lib/format';
import { money, ORDER_STATUS_COLORS, ORDER_STATUS_LABELS, PAYMENT_LABELS } from '@/lib/labels';
import { useOrders } from '@/lib/queries';
import type { Order, OrderStatus } from '@/lib/types';
import { fonts, radius, useTheme } from '@/theme';

type Filter = 'active' | OrderStatus | 'all';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'active', label: 'En curso' },
  { id: 'pending', label: 'Nuevos' },
  { id: 'confirmed', label: 'Confirmados' },
  { id: 'preparing', label: 'En preparación' },
  { id: 'ready', label: 'Listos' },
  { id: 'shipped', label: 'En camino' },
  { id: 'delivered', label: 'Entregados' },
  { id: 'cancelled', label: 'Cancelados' },
  { id: 'all', label: 'Todos' },
];

const isActive = (o: Order) => o.status !== 'delivered' && o.status !== 'cancelled';

export default function OrdersScreen() {
  const { colors } = useTheme();
  const { data, isPending, isError, refetch, isRefetching } = useOrders();
  const [filter, setFilter] = useState<Filter>('active');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const out: Partial<Record<Filter, number>> = {};
    for (const o of data?.orders ?? []) {
      out[o.status] = (out[o.status] ?? 0) + 1;
      if (isActive(o)) out.active = (out.active ?? 0) + 1;
    }
    return out;
  }, [data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, '');
    return (data?.orders ?? []).filter((o) => {
      if (filter === 'active' && !isActive(o)) return false;
      if (filter !== 'active' && filter !== 'all' && o.status !== filter) return false;
      if (!q) return true;
      const name = (o.customer_name || o.contact?.name || '').toLowerCase();
      const phone = o.customer_phone || o.contact?.phone || '';
      return String(o.number).includes(q) || name.includes(q) || phone.includes(q);
    });
  }, [data, filter, query]);

  if (isPending) return <StateView loading />;
  if (isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No pudimos cargar los pedidos"
        action={{ title: 'Reintentar', onPress: () => refetch() }}
      />
    );

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <View style={[styles.top, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={[styles.search, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por #, nombre o teléfono"
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            style={[styles.searchInput, { color: colors.text }]}
            accessibilityLabel="Buscar pedidos"
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {FILTERS.map((f) => {
            const active = filter === f.id;
            const n = f.id === 'all' ? 0 : (counts[f.id] ?? 0);
            return (
              <Pressable
                key={f.id}
                onPress={() => setFilter(f.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primarySoftStrong : 'transparent',
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text variant="label" color={active ? colors.primary : colors.textMuted}>
                  {f.label}
                  {n ? ` · ${n}` : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(o) => o.id}
        renderItem={({ item }) => <OrderRow order={item} />}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        keyboardDismissMode="on-drag"
        contentContainerStyle={rows.length === 0 ? styles.flexGrow : undefined}
        ListEmptyComponent={
          <StateView
            icon={query ? 'search-outline' : 'receipt-outline'}
            title={query ? 'Sin resultados' : 'No hay pedidos aquí'}
            message={query ? 'Prueba con otro número o nombre.' : 'Los pedidos de tus clientes aparecerán aquí.'}
          />
        }
        ListFooterComponent={
          data?.truncated ? (
            <Text variant="caption" muted style={styles.footer}>
              Se muestran los 200 pedidos más recientes. Busca por número para encontrar uno anterior.
            </Text>
          ) : undefined
        }
      />
    </View>
  );
}

function OrderRow({ order: o }: { order: Order }) {
  const { colors } = useTheme();
  const name = o.customer_name || o.contact?.name || o.customer_phone || 'Cliente';
  const items = o.order_items?.[0]?.count ?? 0;
  const color = ORDER_STATUS_COLORS[o.status] ?? colors.textMuted;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })}
      accessibilityRole="button"
      accessibilityLabel={`Pedido ${o.number}, ${name}, ${ORDER_STATUS_LABELS[o.status]}`}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' },
      ]}>
      <View style={styles.flex}>
        <View style={styles.line}>
          <Text variant="bodyStrong">#{o.number}</Text>
          <Text numberOfLines={1} style={styles.flex}>
            {name}
          </Text>
          <Text variant="caption" muted>
            {listTime(o.created_at)}
          </Text>
        </View>
        <View style={styles.line}>
          <View style={[styles.status, { backgroundColor: `${color}22` }]}>
            <Text variant="caption" color={color} style={styles.bold}>
              {ORDER_STATUS_LABELS[o.status] ?? o.status}
            </Text>
          </View>
          <Text
            variant="caption"
            color={
              o.payment_status === 'paid'
                ? colors.primary
                : o.payment_status === 'proof_received'
                  ? colors.warning
                  : colors.textMuted
            }
            numberOfLines={1}
            style={styles.flex}>
            {PAYMENT_LABELS[o.payment_status] ?? o.payment_status}
            {items ? ` · ${items} producto${items > 1 ? 's' : ''}` : ''}
          </Text>
          <Text variant="bodyStrong">{money(o.total, o.currency)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexGrow: { flexGrow: 1 },
  top: { paddingHorizontal: 16, paddingBottom: 12, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.lg, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, paddingVertical: 10 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1 },
  row: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 2 },
  status: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill },
  bold: { fontFamily: fonts.semibold },
  footer: { textAlign: 'center', padding: 16 },
});
