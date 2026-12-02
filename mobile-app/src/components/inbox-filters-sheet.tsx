import { Switch, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ChannelIcon } from '@/components/ui/channel-icon';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { DEFAULT_FILTERS, SORT_MODES, type ConversationFilters, type SortMode } from '@/lib/inbox/filters';
import { PRIORITY_ORDER } from '@/lib/inbox/priority';
import { PRIORITY_COLORS, PRIORITY_LABELS, SORT_LABELS, STATUS_LABELS } from '@/lib/labels';
import type { Directory, Tag } from '@/lib/types';
import { useTheme } from '@/theme';

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Channel, status, tags, priority and sort (the web inbox's filter bar). */
export function InboxFiltersSheet({
  visible,
  onClose,
  filters,
  onChange,
  sort,
  onSort,
  channels,
  tags,
}: {
  visible: boolean;
  onClose: () => void;
  filters: ConversationFilters;
  onChange: (f: ConversationFilters) => void;
  sort: SortMode;
  onSort: (s: SortMode) => void;
  channels: Directory['channels'];
  tags: Tag[];
}) {
  const { colors } = useTheme();
  const set = (patch: Partial<ConversationFilters>) => onChange({ ...filters, ...patch });
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Filtros"
      footer={
        <View style={styles.footer}>
          <Button
            title="Limpiar"
            variant="secondary"
            style={styles.flex}
            onPress={() => {
              set({
                status: DEFAULT_FILTERS.status,
                channelId: null,
                tagIds: [],
                includeContactTags: false,
                priorities: [],
              });
              onSort('recent');
            }}
          />
          <Button title="Ver resultados" style={styles.flex} onPress={onClose} />
        </View>
      }>
      <Group title="Orden">
        {SORT_MODES.map((m) => (
          <SheetOption key={m} label={SORT_LABELS[m]} selected={sort === m} onPress={() => onSort(m)} />
        ))}
      </Group>

      {filters.view !== 'resolved' ? (
        <Group title="Estado">
          {(['all', 'open', 'pending'] as const).map((s) => (
            <SheetOption
              key={s}
              label={s === 'all' ? 'Abiertas y pendientes' : STATUS_LABELS[s]}
              selected={filters.status === s}
              onPress={() => set({ status: s })}
            />
          ))}
        </Group>
      ) : null}

      {channels.length > 1 ? (
        <Group title="Canal">
          <SheetOption
            label="Todos los canales"
            selected={!filters.channelId}
            onPress={() => set({ channelId: null })}
          />
          {channels.map((ch) => (
            <SheetOption
              key={ch.id}
              label={ch.name}
              description={ch.display_handle}
              icon={<ChannelIcon type={ch.type} size={26} />}
              selected={filters.channelId === ch.id}
              onPress={() => set({ channelId: ch.id })}
            />
          ))}
        </Group>
      ) : null}

      <Group title="Prioridad">
        {PRIORITY_ORDER.map((p) => (
          <SheetOption
            key={p}
            multi
            label={PRIORITY_LABELS[p]}
            icon={<View style={[styles.dot, { backgroundColor: PRIORITY_COLORS[p] }]} />}
            selected={filters.priorities.includes(p)}
            onPress={() => set({ priorities: toggle(filters.priorities, p) })}
          />
        ))}
      </Group>

      <Group title="Etiquetas">
        {tags.length === 0 ? (
          <Text muted style={styles.empty}>
            Aún no hay etiquetas. Créalas desde una conversación o en whasalia.com.
          </Text>
        ) : (
          <>
            {tags.map((t) => (
              <SheetOption
                key={t.id}
                multi
                label={t.name}
                icon={<View style={[styles.dot, { backgroundColor: t.color || colors.textMuted }]} />}
                selected={filters.tagIds.includes(t.id)}
                onPress={() => set({ tagIds: toggle(filters.tagIds, t.id) })}
              />
            ))}
            <View style={styles.switchRow}>
              <Text style={styles.flex}>Incluir etiquetas del contacto</Text>
              <Switch
                value={filters.includeContactTags}
                onValueChange={(v) => set({ includeContactTags: v })}
                trackColor={{ true: colors.primary }}
                accessibilityLabel="Incluir etiquetas del contacto"
              />
            </View>
          </>
        )}
      </Group>
    </Sheet>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Text variant="label" muted style={styles.groupTitle} accessibilityRole="header">
        {title.toUpperCase()}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footer: { flexDirection: 'row', gap: 10 },
  group: { marginBottom: 10 },
  groupTitle: { paddingHorizontal: 10, paddingTop: 8, paddingBottom: 2 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  empty: { paddingHorizontal: 10, paddingVertical: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, gap: 12 },
});
