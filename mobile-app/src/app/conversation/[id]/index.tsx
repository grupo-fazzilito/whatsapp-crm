import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Composer } from '@/components/composer';
import { ConversationActions, type ActionSheet } from '@/components/conversation-actions';
import { contactName } from '@/components/conversation-row';
import { MessageBubble } from '@/components/message-bubble';
import { Avatar } from '@/components/ui/avatar';
import { channelLabel } from '@/components/ui/channel-icon';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { authCookieHeader } from '@/lib/api';
import { clockTime, dayLabel, replyWindow } from '@/lib/format';
import { useAddNote, useConversations, useMarkRead, useMessages, useSend } from '@/lib/queries';
import type { Message } from '@/lib/types';
import { radius, useTheme } from '@/theme';

type Row = { kind: 'message'; message: Message } | { kind: 'day'; id: string; label: string };

/** Newest first (inverted list) with a day separator above each day. */
function buildRows(messages: Message[]): Row[] {
  const rows: Row[] = [];
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    rows.push({ kind: 'message', message: m });
    const prev = messages[i - 1];
    const day = new Date(m.created_at).toDateString();
    if (!prev || new Date(prev.created_at).toDateString() !== day) {
      rows.push({ kind: 'day', id: `day-${day}`, label: dayLabel(m.created_at) });
    }
  }
  return rows;
}

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const headerHeight = useHeaderHeight();
  const conversations = useConversations();
  const conversation = conversations.data?.find((c) => c.id === id);
  const messages = useMessages(id);
  const markRead = useMarkRead();
  const send = useSend(id);
  const addNote = useAddNote(id);
  const [sheet, setSheet] = useState<ActionSheet>(null);
  const [cookie, setCookie] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    authCookieHeader().then(setCookie);
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Opening the chat (or a new message arriving while open) clears the unread count.
  const unread = conversation?.unread_count ?? 0;
  const { mutate: markReadMutate } = markRead;
  useEffect(() => {
    if (id && unread > 0) markReadMutate(id);
  }, [id, unread, markReadMutate]);

  const rows = useMemo(() => buildRows(messages.data ?? []), [messages.data]);

  const lastCustomerAt = useMemo(() => {
    const list = messages.data ?? [];
    for (let i = list.length - 1; i >= 0; i--) if (list[i].sender_type === 'customer') return list[i].created_at;
    return null;
  }, [messages.data]);
  const window = replyWindow(conversation?.channel_type ?? null, lastCustomerAt, now);

  const name = conversation ? contactName(conversation) : '';
  const aiPaused = conversation?.ai_paused_until && new Date(conversation.ai_paused_until).getTime() > now;

  const openDetails = () => router.push({ pathname: '/conversation/[id]/details', params: { id } });

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <Pressable
              onPress={openDetails}
              accessibilityRole="button"
              accessibilityLabel={`${name}, ver contacto y CRM`}
              style={styles.header}>
              <Avatar name={name} uri={conversation?.contact?.avatar_url} size={34} />
              <View style={styles.flexShrink}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {name}
                </Text>
                <Text variant="caption" muted numberOfLines={1}>
                  {channelLabel(conversation?.channel_type ?? null)}
                  {window.applies ? ` · ${window.label}` : ''}
                </Text>
              </View>
            </Pressable>
          ),
          headerRight: () =>
            conversation ? (
              <Pressable
                onPress={() => setSheet('menu')}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Acciones de la conversación"
                style={styles.headerBtn}>
                <Ionicons name="ellipsis-horizontal-circle-outline" size={26} color={colors.primary} />
              </Pressable>
            ) : null,
        }}
      />
      {conversation ? (
        <ConversationActions conversation={conversation} sheet={sheet} onSheet={setSheet} onOpenDetails={openDetails} />
      ) : null}

      {conversation?.needs_human_since || aiPaused ? (
        <View
          style={[
            styles.banner,
            { backgroundColor: conversation?.needs_human_since ? colors.warningSoft : colors.primarySoft },
          ]}>
          <Text variant="caption" color={conversation?.needs_human_since ? colors.warning : colors.primary}>
            {conversation?.needs_human_since
              ? 'El cliente pidió hablar con una persona.'
              : `Agente IA en pausa hasta las ${clockTime(conversation!.ai_paused_until!)}.`}
          </Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? headerHeight : 0}>
        {messages.isPending ? (
          <StateView loading />
        ) : messages.isError ? (
          <StateView
            icon="cloud-offline-outline"
            title="No pudimos cargar los mensajes"
            action={{ title: 'Reintentar', onPress: () => messages.refetch() }}
          />
        ) : (
          <FlatList
            inverted
            data={rows}
            keyExtractor={(r) => (r.kind === 'day' ? r.id : r.message.id)}
            renderItem={({ item }) =>
              item.kind === 'day' ? (
                <View style={styles.day}>
                  <Text variant="caption" muted style={[styles.dayText, { backgroundColor: colors.surfaceAlt }]}>
                    {item.label}
                  </Text>
                </View>
              ) : (
                <MessageBubble message={item.message} cookie={cookie} />
              )
            }
            contentContainerStyle={styles.list}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
          />
        )}
        <Composer
          conversationId={id}
          channelId={conversation?.channel_id ?? null}
          channelType={conversation?.channel_type ?? null}
          onSend={(body) => send.mutateAsync(body)}
          onNote={(text) => addNote.mutateAsync(text)}
          windowClosed={window.expired}
        />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 240 },
  headerBtn: { paddingHorizontal: 4 },
  list: { paddingVertical: 10 },
  day: { alignItems: 'center', marginVertical: 8 },
  dayText: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill, overflow: 'hidden' },
  banner: { paddingHorizontal: 16, paddingVertical: 8 },
});
