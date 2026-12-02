import { Pressable, StyleSheet, View } from 'react-native';

import { listTime } from '@/lib/format';
import type { Conversation } from '@/lib/types';
import { fonts, radius, useTheme } from '@/theme';

import { Avatar } from './ui/avatar';
import { ChannelIcon } from './ui/channel-icon';
import { Text } from './ui/text';

export function contactName(c: Conversation): string {
  return c.contact?.name?.trim() || c.contact?.phone || 'Sin nombre';
}

export function ConversationRow({ item, onPress }: { item: Conversation; onPress: () => void }) {
  const { colors } = useTheme();
  const unread = item.unread_count ?? 0;
  const needsHuman = !!item.needs_human_since && item.status !== 'resolved' && item.status !== 'closed';
  const name = contactName(item);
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
        {needsHuman ? (
          <View style={[styles.pill, { backgroundColor: colors.warningSoft }]}>
            <Text variant="caption" color={colors.warning} style={styles.bold}>
              Necesita humano
            </Text>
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
  pill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, marginTop: 2 },
});
