import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ContactTab } from '@/components/contact-tab';
import { ConversationActions, useAssignmentLabel, type ActionSheet } from '@/components/conversation-actions';
import { contactName } from '@/components/conversation-row';
import { CrmTab } from '@/components/crm-tab';
import { Avatar } from '@/components/ui/avatar';
import { ChannelIcon, channelLabel } from '@/components/ui/channel-icon';
import { Pill, Row, Section } from '@/components/ui/section';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { useNow } from '@/hooks/use-now';
import { clockTime } from '@/lib/format';
import { priorityOf } from '@/lib/inbox/priority';
import { PRIORITY_COLORS, PRIORITY_LABELS, STATUS_LABELS } from '@/lib/labels';
import { useConversations, useTags } from '@/lib/queries';
import type { Tag } from '@/lib/types';
import { radius, useTheme } from '@/theme';

/** The web inbox's right panel: attention, contact and CRM of one conversation. */
export default function ConversationDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const conversations = useConversations();
  const c = conversations.data?.find((x) => x.id === id);
  const tags = useTags();
  const labels = useAssignmentLabel(c);
  const [sheet, setSheet] = useState<ActionSheet>(null);
  const [tab, setTab] = useState<'contact' | 'crm'>('contact');
  const now = useNow();

  if (conversations.isPending) return <StateView loading />;
  if (!c) return <StateView icon="chatbubbles-outline" title="No encontramos esta conversación" />;

  const name = contactName(c);
  const priority = priorityOf(c.priority);
  const aiPaused = !!c.ai_paused_until && new Date(c.ai_paused_until).getTime() > now;
  const convTags = (c.conversation_tags ?? [])
    .map((t) => tags.data?.find((x) => x.id === t.tag_id))
    .filter((t): t is Tag => !!t);

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <View>
            <Avatar name={name} uri={c.contact?.avatar_url} size={72} />
            <View style={styles.heroChannel}>
              <ChannelIcon type={c.channel_type} size={26} />
            </View>
          </View>
          <Text variant="title" style={styles.center} numberOfLines={2}>
            {name}
          </Text>
          <Text muted style={styles.center}>
            {[c.contact?.phone, c.channel_name || channelLabel(c.channel_type)].filter(Boolean).join(' · ')}
          </Text>
          {c.needs_human_since ? (
            <View style={[styles.alert, { backgroundColor: colors.warningSoft }]}>
              <Ionicons name="hand-left-outline" size={16} color={colors.warning} />
              <Text variant="label" color={colors.warning}>
                El cliente pidió hablar con una persona
              </Text>
            </View>
          ) : null}
        </View>

        <Section title="Atención" action={{ label: 'Acciones', onPress: () => setSheet('menu') }}>
          <Row
            icon="ellipse-outline"
            label="Estado"
            value={STATUS_LABELS[c.status] ?? c.status}
            onPress={() => setSheet('status')}
          />
          <Row
            icon="flag-outline"
            label="Prioridad"
            value={PRIORITY_LABELS[priority]}
            onPress={() => setSheet('priority')}
            right={<View style={[styles.dot, { backgroundColor: PRIORITY_COLORS[priority] }]} />}
          />
          <Row
            icon="person-outline"
            label="Asignada a"
            value={labels.team ? `${labels.person} · ${labels.team}` : labels.person}
            onPress={() => setSheet('assign')}
          />
          <Row
            icon="sparkles-outline"
            label="Agente IA"
            value={
              labels.ai
                ? aiPaused
                  ? `${labels.ai} · en pausa hasta las ${clockTime(c.ai_paused_until!)}`
                  : `${labels.ai} · activo`
                : 'Sin agente IA'
            }
            onPress={() => setSheet('ai')}
          />
          <Pressable
            onPress={() => setSheet('tags')}
            accessibilityRole="button"
            accessibilityLabel="Etiquetas de la conversación"
            style={styles.tagsRow}>
            <Ionicons name="pricetags-outline" size={20} color={colors.textMuted} />
            <View style={styles.flex}>
              <Text variant="caption" muted>
                Etiquetas de la conversación
              </Text>
              {convTags.length ? (
                <View style={styles.pills}>
                  {convTags.map((t) => (
                    <Pill key={t.id} label={t.name} color={t.color} />
                  ))}
                </View>
              ) : (
                <Text>Agregar etiquetas</Text>
              )}
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </Section>

        <View style={[styles.tabs, { backgroundColor: colors.surfaceAlt }]} accessibilityRole="tablist">
          {(['contact', 'crm'] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t }}
              style={[styles.tab, tab === t && { backgroundColor: colors.surface }]}>
              <Text variant="label" color={tab === t ? colors.text : colors.textMuted}>
                {t === 'contact' ? 'Contacto' : 'CRM'}
              </Text>
            </Pressable>
          ))}
        </View>

        {tab === 'contact' ? (
          <ContactTab contactId={c.contact_id} />
        ) : (
          <CrmTab contactId={c.contact_id} conversationId={c.id} />
        )}
      </ScrollView>
      <ConversationActions conversation={c} sheet={sheet} onSheet={setSheet} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 20, paddingBottom: 48 },
  hero: { alignItems: 'center', gap: 6 },
  heroChannel: { position: 'absolute', right: -2, bottom: -2 },
  center: { textAlign: 'center' },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    marginTop: 6,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  tagsRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  tabs: { flexDirection: 'row', padding: 3, borderRadius: radius.lg },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.md },
});
