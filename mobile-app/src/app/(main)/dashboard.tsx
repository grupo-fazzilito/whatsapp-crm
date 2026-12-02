import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Section } from '@/components/ui/section';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { listTime } from '@/lib/format';
import { money } from '@/lib/labels';
import { useActivity, useDashboard } from '@/lib/queries';
import type { ActivityItem, DashboardKpis } from '@/lib/types';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

// Same KPI ids as the web dashboard; the server drops what this member may not see.
const IDS = [
  'unanswered',
  'active_conversations',
  'conversations_handled',
  'messages_today',
  'new_leads',
  'tasks_due',
  'open_deals',
  'orders_today',
  'bookings_today',
  'ai_today',
  'first_response',
  'hot_leads',
];

type Card = {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  hint?: string;
  tone?: 'warning' | 'primary';
  to?: Href;
};

function trend(cur: number, prev: number, unit: string): string {
  if (!prev) return cur ? `Nuevo esta semana` : `Sin ${unit} la semana pasada`;
  const pct = Math.round(((cur - prev) / prev) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}% vs. semana pasada`;
}

function minutes(m: number | null): string {
  if (m === null || m === undefined) return '—';
  if (m < 1) return '< 1 min';
  if (m < 60) return `${Math.round(m)} min`;
  return `${(m / 60).toFixed(1)} h`;
}

function cards(d: DashboardKpis): Card[] {
  const out: Card[] = [];
  if (d.unanswered)
    out.push({
      key: 'unanswered',
      icon: 'alert-circle-outline',
      label: 'Sin responder',
      value: String(d.unanswered.count),
      hint: d.unanswered.oldestSince ? `La más antigua: ${listTime(d.unanswered.oldestSince)}` : 'Todo al día',
      tone: d.unanswered.count ? 'warning' : undefined,
      to: '/',
    });
  if (d.active_conversations)
    out.push({
      key: 'active',
      icon: 'chatbubbles-outline',
      label: 'Conversaciones activas',
      value: String(d.active_conversations.current),
      hint: trend(d.active_conversations.current, d.active_conversations.previous, 'conversaciones'),
      to: '/',
    });
  if (d.conversations_handled)
    out.push({
      key: 'handled',
      icon: 'checkmark-done-outline',
      label: 'Atendidas hoy',
      value: String(d.conversations_handled.total),
      hint: `IA ${d.conversations_handled.ai} · Equipo ${d.conversations_handled.human}`,
    });
  if (d.messages_today)
    out.push({
      key: 'messages',
      icon: 'swap-vertical-outline',
      label: 'Mensajes hoy',
      value: String(d.messages_today.inbound + d.messages_today.outbound),
      hint: `${d.messages_today.inbound} recibidos · ${d.messages_today.outbound} enviados`,
    });
  if (d.new_leads)
    out.push({
      key: 'leads',
      icon: 'person-add-outline',
      label: 'Clientes nuevos',
      value: String(d.new_leads.current),
      hint: trend(d.new_leads.current, d.new_leads.previous, 'clientes'),
      to: '/contacts',
    });
  if (d.tasks_due)
    out.push({
      key: 'tasks',
      icon: 'checkbox-outline',
      label: 'Tareas para hoy',
      value: String(d.tasks_due.today + d.tasks_due.overdue),
      hint: d.tasks_due.overdue ? `${d.tasks_due.overdue} vencidas` : `${d.tasks_due.open} abiertas`,
      tone: d.tasks_due.overdue ? 'warning' : undefined,
      to: '/tasks',
    });
  if (d.open_deals)
    out.push({
      key: 'deals',
      icon: 'git-branch-outline',
      label: 'Negocios abiertos',
      value: money(d.open_deals.value, d.open_deals.currency),
      hint: `${d.open_deals.count} en tus embudos`,
      to: '/pipelines',
    });
  if (d.orders_today)
    out.push({
      key: 'orders',
      icon: 'bag-handle-outline',
      label: 'Pedidos hoy',
      value: String(d.orders_today.today),
      hint: `${money(d.orders_today.revenue, d.orders_today.currency)} · ${d.orders_today.pending} por atender`,
      tone: d.orders_today.pending ? 'primary' : undefined,
      to: '/orders',
    });
  if (d.bookings_today)
    out.push({
      key: 'bookings',
      icon: 'calendar-outline',
      label: 'Reservas hoy',
      value: String(d.bookings_today.today),
    });
  if (d.ai_today)
    out.push({
      key: 'ai',
      icon: 'sparkles-outline',
      label: 'Respuestas de la IA hoy',
      value: String(d.ai_today.replies),
      hint: `${d.ai_today.conversations} chats · ${d.ai_today.handovers} pasados a una persona`,
      to: '/agents',
    });
  if (d.first_response)
    out.push({
      key: 'first',
      icon: 'timer-outline',
      label: 'Primera respuesta',
      value: minutes(d.first_response.thisWeekAvg),
      hint: `Semana pasada: ${minutes(d.first_response.lastWeekAvg)}`,
    });
  if (d.hot_leads)
    out.push({
      key: 'hot',
      icon: 'flame-outline',
      label: 'Interesados calientes',
      value: String(d.hot_leads.hot),
      hint: `${d.hot_leads.warm} tibios · ${d.hot_leads.qualifiedWeek} calificados esta semana`,
    });
  return out;
}

/** Web "/dashboard": today's numbers, next bookings and recent activity. */
export default function DashboardScreen() {
  const { colors } = useTheme();
  const { user } = useSession();
  const kpis = useDashboard(IDS);
  const activity = useActivity();

  if (kpis.isPending) return <StateView loading />;
  if (kpis.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No pudimos cargar el inicio"
        action={{ title: 'Reintentar', onPress: () => kpis.refetch() }}
      />
    );

  const list = cards(kpis.data ?? {});
  const upcoming = kpis.data?.bookings_today?.upcoming ?? [];
  const first = (user?.name || '').split(' ')[0];

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
      refreshControl={
        <RefreshControl
          refreshing={kpis.isRefetching}
          onRefresh={() => {
            void kpis.refetch();
            void activity.refetch();
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }>
      <Text variant="title">{first ? `Hola, ${first}` : 'Hola'}</Text>
      <View style={styles.grid}>
        {list.map((c) => (
          <KpiCard key={c.key} card={c} />
        ))}
      </View>

      {upcoming.length ? (
        <Section title="Próximas reservas">
          {upcoming.map((b, i) => (
            <View
              key={b.id}
              style={[
                styles.item,
                i < upcoming.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                },
              ]}>
              <Ionicons name="calendar-outline" size={18} color={colors.primary} />
              <View style={styles.flex}>
                <Text variant="label">{b.customer_name || 'Cliente'}</Text>
                <Text variant="caption" muted>
                  {[b.service || b.product, `${b.date} · ${b.time}`].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </View>
          ))}
        </Section>
      ) : null}

      {activity.data?.length ? (
        <Section title="Actividad reciente">
          {activity.data.map((a, i, all) => (
            <ActivityRow key={a.id} item={a} last={i === all.length - 1} />
          ))}
        </Section>
      ) : null}
    </ScrollView>
  );
}

function KpiCard({ card: c }: { card: Card }) {
  const { colors } = useTheme();
  const tint = c.tone === 'warning' ? colors.warning : colors.primary;
  return (
    <Pressable
      disabled={!c.to}
      onPress={() => c.to && router.navigate(c.to)}
      accessibilityRole={c.to ? 'button' : undefined}
      accessibilityLabel={`${c.label}: ${c.value}`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
          borderColor: c.tone ? tint : colors.border,
        },
      ]}>
      <View style={styles.cardTop}>
        <Ionicons name={c.icon} size={18} color={c.tone ? tint : colors.textMuted} />
        <Text variant="caption" muted numberOfLines={2} style={styles.flex}>
          {c.label}
        </Text>
      </View>
      <Text style={[styles.value, { color: c.tone ? tint : colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {c.value}
      </Text>
      {c.hint ? (
        <Text variant="caption" muted numberOfLines={2}>
          {c.hint}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Web links → app screens (only the ones the app has). */
function target(href: string | undefined): Href | null {
  if (!href) return null;
  const conv = href.match(/^\/inbox\?c=([\w-]+)/);
  if (conv) return { pathname: '/conversation/[id]', params: { id: conv[1] } };
  if (href.startsWith('/contacts')) return '/contacts';
  if (href.startsWith('/pipelines')) return '/pipelines';
  return null;
}

function ActivityRow({ item, last }: { item: ActivityItem; last: boolean }) {
  const { colors } = useTheme();
  const to = target(item.href);
  return (
    <Pressable
      disabled={!to}
      onPress={() => to && router.push(to)}
      style={({ pressed }) => [
        styles.item,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
        pressed && { backgroundColor: colors.surfaceAlt },
      ]}>
      <View style={styles.flex}>
        <Text numberOfLines={2}>{item.text}</Text>
        <Text variant="caption" muted>
          {listTime(item.at)}
        </Text>
      </View>
      {to ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 20, paddingBottom: 40 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { flexBasis: '45%', flexGrow: 1, borderWidth: 1, borderRadius: radius.lg, padding: 12, gap: 6 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  value: { fontFamily: fonts.bold, fontSize: 24 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
});
