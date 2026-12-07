import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ConversationRow } from '@/components/conversation-row';
import { InboxFiltersSheet } from '@/components/inbox-filters-sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { useNavContext } from '@/hooks/use-nav-context';
import {
  DEFAULT_FILTERS,
  filterAndSort,
  INBOX_VIEWS,
  matchesFilters,
  type ConversationFilters,
  type InboxView,
  type SortMode,
} from '@/lib/inbox/filters';
import { VIEW_LABELS } from '@/lib/labels';
import { homeScreen } from '@/lib/nav';
import { useConversations, useDirectory, useTags } from '@/lib/queries';
import type { Conversation } from '@/lib/types';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

const isUnread = (c: Conversation) => (c.unread_count ?? 0) > 0;

/** The app opens here; an agent without the Inbox goes to their first section instead. */
export default function InboxScreen() {
  const home = homeScreen(useNavContext());
  if (home !== 'index') return <Redirect href={`/${home}` as Href} />;
  return <InboxList />;
}

function InboxList() {
  const { colors } = useTheme();
  const { user } = useSession();
  const { data, isPending, isError, refetch, isRefetching } = useConversations();
  const directory = useDirectory();
  const tags = useTags();
  const [filters, setFilters] = useState<ConversationFilters>(DEFAULT_FILTERS);
  const [sort, setSort] = useState<SortMode>('recent');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [query, setQuery] = useState('');
  // Menu's «Atención requerida» opens this view (web /inbox?view=attention).
  const { view, at } = useLocalSearchParams<{ view?: string; at?: string }>();
  const [lastAt, setLastAt] = useState(at);
  if (at !== lastAt) {
    setLastAt(at);
    if (view === 'attention') setFilters({ ...filters, view: 'attention' });
  }

  const f = useMemo<ConversationFilters>(
    () => ({ ...filters, search: query, currentUserId: user?.id ?? null }),
    [filters, query, user?.id],
  );

  // Per-view counts with the other filters applied (like the web tabs).
  const counts = useMemo(() => {
    const out = {} as Record<InboxView, number>;
    for (const v of INBOX_VIEWS) {
      const vf = { ...f, view: v, status: v === 'resolved' ? 'all' : f.status } as ConversationFilters;
      out[v] = (data ?? []).reduce((n, c) => (matchesFilters(c, vf) ? n + 1 : n), 0);
    }
    return out;
  }, [data, f]);

  const rows = useMemo(() => {
    const list = filterAndSort(data ?? [], f, sort);
    return unreadOnly ? list.filter(isUnread) : list;
  }, [data, f, sort, unreadOnly]);

  const extra =
    (filters.channelId ? 1 : 0) +
    (filters.status !== 'all' ? 1 : 0) +
    (filters.tagIds.length ? 1 : 0) +
    (filters.priorities.length ? 1 : 0) +
    (sort !== 'recent' ? 1 : 0);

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
        <View style={styles.chipsRow}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {INBOX_VIEWS.map((v) => (
              <Chip
                key={v}
                label={VIEW_LABELS[v]}
                count={v === 'resolved' ? 0 : counts[v]}
                active={filters.view === v}
                warn={v === 'attention' && counts.attention > 0}
                onPress={() => setFilters({ ...filters, view: v })}
              />
            ))}
            <Chip label="No leídas" active={unreadOnly} onPress={() => setUnreadOnly((u) => !u)} />
          </ScrollView>
          <Pressable
            onPress={() => setSheet(true)}
            accessibilityRole="button"
            accessibilityLabel={extra ? `Filtros, ${extra} activos` : 'Filtros'}
            hitSlop={6}
            style={[styles.filterBtn, { borderColor: extra ? colors.primary : colors.border }]}>
            <Ionicons name="options-outline" size={18} color={extra ? colors.primary : colors.text} />
            {extra ? (
              <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                <Text variant="caption" color={colors.onPrimary}>
                  {extra}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>
      <InboxFiltersSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        filters={filters}
        onChange={setFilters}
        sort={sort}
        onSort={setSort}
        channels={directory.data?.channels ?? []}
        tags={tags.data ?? []}
      />
      <FlatList
        data={rows}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <ConversationRow
            item={item}
            tags={tags.data}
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
            title={query ? 'Sin resultados' : !data?.length ? 'Aún no hay conversaciones' : 'Todo al día'}
            message={
              query
                ? 'Prueba con otro nombre o número.'
                : !data?.length
                  ? 'Cuando un cliente te escriba, aparecerá aquí.'
                  : 'No hay conversaciones con estos filtros.'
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
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', gap: 8, paddingRight: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1 },
  filterBtn: {
    width: 36,
    height: 34,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
});

function Chip({
  label,
  count,
  active,
  warn,
  onPress,
}: {
  label: string;
  count?: number;
  active: boolean;
  warn?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const fg = active ? colors.primary : warn ? colors.warning : colors.textMuted;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.chip,
        {
          backgroundColor: active ? colors.primarySoftStrong : 'transparent',
          borderColor: active ? colors.primary : warn ? colors.warning : colors.border,
        },
      ]}>
      <Text variant="label" color={fg}>
        {label}
        {count ? ` · ${count}` : ''}
      </Text>
    </Pressable>
  );
}
