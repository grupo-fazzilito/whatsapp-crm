import { Pressable, StyleSheet, View } from 'react-native';

import { listTime } from '@/lib/format';
import { priorityOf } from '@/lib/inbox/priority';
import { PRIORITY_COLORS, PRIORITY_LABELS } from '@/lib/labels';
import type { Conversation, Tag } from '@/lib/types';
import { fonts, radius, useTheme } from '@/theme';

import { Avatar } from './ui/avatar';
import { ChannelIcon } from './ui/channel-icon';
import { Text } from './ui/text';

export function contactName(c: Conversation): string {
  return c.contact?.name?.trim() || c.contact?.phone || 'Sin nombre';
}

export function ConversationRow({ item, tags, onPress }: { item: Conversation; tags?: Tag[]; onPress: () => void }) {
  const { colors } = useTheme();
  const unread = item.unread_count ?? 0;
  const needsHuman = !!item.needs_human_since && item.status !== 'resolved' && item.status !== 'closed';
  const name = contactName(item);
  const priority = priorityOf(item.priority);
  const flagged = priority === 'urgent' || priority === 'high';
  const rowTags = (item.conversation_tags ?? [])
    .map((t) => tags?.find((x) => x.id === t.tag_id))
    .filter((t): t is Tag => !!t)
    .slice(0, 3);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}${unread ? `, ${unread} sin leer` : ''}${needsHuman ? ', necesita humano' : ''}`}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceAlt : 'transparent' }]}>
      <View>
        <Avatar name={name} uri={item.contact?.avatar_url} size={50} />
        <View style={styles.channel}>
          <ChannelIcon type={item.channel_type} size={20} />
        </View>
      </View>
      <View style={[styles.body, { borderBottomColor: colors.border }]}>
        <View style={styles.line}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.flex}>
            {name}
          </Text>
          <Text
            variant="caption"
            color={unread ? colors.primary : colors.textMuted}
            style={unread ? styles.bold : undefined}>
            {listTime(item.last_message_at)}
          </Text>
        </View>
        <View style={styles.line}>
          <Text variant="label" muted numberOfLines={1} style={[styles.flex, unread ? { color: colors.text } : null]}>
            {item.last_message_text || ' '}
          </Text>
          {unread > 0 ? (
            <View style={[styles.count, { backgroundColor: colors.primary }]}>
              <Text variant="caption" color={colors.onPrimary} style={styles.bold}>
                {unread > 99 ? '99+' : unread}
              </Text>
            </View>
          ) : null}
        </View>
        {needsHuman || flagged || rowTags.length ? (
          <View style={styles.pills}>
            {needsHuman ? (
              <View style={[styles.pill, { backgroundColor: colors.warningSoft }]}>
                <Text variant="caption" color={colors.warning} style={styles.bold}>
                  Necesita humano
                </Text>
              </View>
            ) : null}
            {flagged ? (
              <View style={[styles.pill, { backgroundColor: `${PRIORITY_COLORS[priority]}22` }]}>
                <Text variant="caption" color={PRIORITY_COLORS[priority]} style={styles.bold}>
                  {PRIORITY_LABELS[priority]}
                </Text>
              </View>
            ) : null}
            {rowTags.map((t) => (
              <View key={t.id} style={[styles.pill, styles.tag, { borderColor: t.color || colors.border }]}>
                <View style={[styles.dot, { backgroundColor: t.color || colors.textMuted }]} />
                <Text variant="caption" muted numberOfLines={1}>
                  {t.name}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingLeft: 16, gap: 12, alignItems: 'center' },
  channel: { position: 'absolute', right: -3, bottom: -3 },
  body: {
    flex: 1,
    paddingVertical: 12,
    paddingRight: 16,
    gap: 3,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  bold: { fontFamily: fonts.semibold },
  count: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, maxWidth: 140 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
