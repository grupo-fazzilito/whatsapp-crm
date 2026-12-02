import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';

import { ConversationRow, contactName } from '@/components/conversation-row';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { useConversations } from '@/lib/queries';
import type { Conversation } from '@/lib/types';
import { fonts, radius, useTheme } from '@/theme';

type Filter = 'all' | 'unread' | 'human';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'unread', label: 'No leídas' },
  { id: 'human', label: 'Necesita humano' },
];

const isOpen = (c: Conversation) => c.status !== 'resolved' && c.status !== 'closed';

export default function InboxScreen() {
  const { colors } = useTheme();
  const { data, isPending, isError, refetch, isRefetching } = useConversations();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(
    () => ({
      unread: data?.filter((c) => (c.unread_count ?? 0) > 0).length ?? 0,
      human: data?.filter((c) => c.needs_human_since && isOpen(c)).length ?? 0,
    }),
    [data],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter((c) => {
      if (filter === 'unread' && !(c.unread_count ?? 0)) return false;
      if (filter === 'human' && !(c.needs_human_since && isOpen(c))) return false;
      if (!q) return true;
      return (
        contactName(c).toLowerCase().includes(q) ||
        (c.contact?.phone ?? '').includes(q) ||
        (c.last_message_text ?? '').toLowerCase().includes(q)
      );
    });
  }, [data, filter, query]);

  if (isPending) return <StateView loading />;
  if (isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No pudimos cargar la bandeja"
        message="Revisa tu conexión."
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
            placeholder="Buscar por nombre, teléfono o mensaje"
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            style={[styles.searchInput, { color: colors.text }]}
            accessibilityLabel="Buscar conversaciones"
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
        <View style={styles.chips}>
          {FILTERS.map((f) => {
            const active = filter === f.id;
            const n = f.id === 'unread' ? counts.unread : f.id === 'human' ? counts.human : 0;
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
                  {n > 0 ? ` · ${n}` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <ConversationRow
            item={item}
            onPress={() => router.push({ pathname: '/conversation/[id]', params: { id: item.id } })}
          />
        )}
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
            icon={query ? 'search-outline' : 'chatbubbles-outline'}
            title={query ? 'Sin resultados' : filter === 'all' ? 'Aún no hay conversaciones' : 'Todo al día'}
            message={
              query
                ? 'Prueba con otro nombre o número.'
                : filter === 'all'
                  ? 'Cuando un cliente te escriba, aparecerá aquí.'
                  : 'No hay conversaciones en este filtro.'
            }
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexGrow: { flexGrow: 1 },
  top: { paddingHorizontal: 16, paddingBottom: 12, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.lg, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, paddingVertical: 10 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1 },
});
