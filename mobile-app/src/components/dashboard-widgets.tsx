import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useNow } from '@/hooks/use-now';
import { WIDGETS, type WidgetId } from '@/lib/dashboard';
import { listTime } from '@/lib/format';
import { money } from '@/lib/labels';
import { useBillingStatus, useChannels, useDashboardSection, useMetaUsage } from '@/lib/queries';
import type { ActivityItem, DashboardKpis, PipelineDonut, ResponseTime, SeriesPoint } from '@/lib/types';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

import { Segmented } from './ui/segmented';
import { ChannelIcon, channelLabel } from './ui/channel-icon';
import { Text } from './ui/text';

type Icon = keyof typeof Ionicons.glyphMap;
const nf = new Intl.NumberFormat('es-PE');
const n = (v: number | null | undefined) => nf.format(v ?? 0);

function minutes(m: number | null | undefined): string {
  if (m === null || m === undefined || !Number.isFinite(m)) return '—';
  if (m < 1) return '< 1 min';
  if (m < 60) return `${Math.round(m)} min`;
  return `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`;
}

/** Card shell shared by every widget (the web's `Kpi`). */
function Card({
  id,
  icon,
  tone,
  children,
  link,
}: {
  id: WidgetId;
  icon: Icon;
  tone?: 'warn' | 'danger';
  children: ReactNode;
  link?: { label: string; to: Href };
}) {
  const { colors } = useTheme();
  const tint = tone === 'danger' ? colors.danger : tone === 'warn' ? colors.warning : colors.textMuted;
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: tone ? tint : colors.border }]}>
      <View style={styles.cardHead}>
        <Text variant="label" muted style={styles.flex} numberOfLines={2}>
          {WIDGETS[id].title}
        </Text>
        <View style={[styles.cardIcon, { backgroundColor: tone ? `${tint}22` : colors.surfaceAlt }]}>
          <Ionicons name={icon} size={16} color={tint} />
        </View>
      </View>
      <View style={styles.cardBody}>{children}</View>
      {link ? (
        <Pressable onPress={() => router.navigate(link.to)} accessibilityRole="link" hitSlop={8}>
          <Text variant="caption" color={colors.primary} style={styles.bold}>
            {link.label} →
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Big({ children, color }: { children: ReactNode; color?: string }) {
  const { colors } = useTheme();
  return (
    <Text style={[styles.big, { color: color ?? colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
      {children}
    </Text>
  );
}

function Sub({ children }: { children: ReactNode }) {
  return (
    <Text variant="caption" muted>
      {children}
    </Text>
  );
}

function Loading() {
  const { colors } = useTheme();
  return <ActivityIndicator color={colors.primary} style={styles.loading} />;
}

/** Renders one widget by id; KPI data comes from one shared request. */
export function WidgetView({ id, kpis, loading }: { id: WidgetId; kpis: DashboardKpis | undefined; loading: boolean }) {
  switch (id) {
    case 'tokens':
      return <TokensWidget />;
    case 'connected_accounts':
      return <ConnectedAccountsWidget />;
    case 'meta_free_replies':
      return <MetaFreeRepliesWidget />;
    case 'conversations_chart':
      return <ConversationsChartWidget />;
    case 'pipeline_chart':
      return <PipelineWidget />;
    case 'response_time_chart':
      return <ResponseTimeWidget />;
    case 'activity':
      return <ActivityWidget />;
    case 'quick_actions':
      return <QuickActionsWidget />;
    default:
      return <KpiWidget id={id} kpis={kpis} loading={loading} />;
  }
}

function KpiWidget({ id, kpis, loading }: { id: WidgetId; kpis: DashboardKpis | undefined; loading: boolean }) {
  const { colors } = useTheme();
  const { workspace } = useSession();
  const now = useNow();
  const cur = (c: string | null | undefined) => c || workspace?.currency || 'PEN';
  if (loading && !kpis)
    return (
      <Card id={id} icon="ellipsis-horizontal">
        <Loading />
      </Card>
    );
  const d = kpis ?? {};

  switch (id) {
    case 'conversations_handled': {
      const v = d.conversations_handled;
      return (
        <Card id={id} icon="chatbubbles-outline">
          <Big>{n(v?.total)}</Big>
          <Sub>
            IA: {n(v?.ai)} · Equipo: {n(v?.human)}
          </Sub>
          <Sub>{n(v?.yesterday)} ayer</Sub>
        </Card>
      );
    }
    case 'new_leads':
      return (
        <Card id={id} icon="person-add-outline" link={{ label: 'Contactos', to: '/contacts' }}>
          <Big>{n(d.new_leads?.current)}</Big>
          <Sub>{n(d.new_leads?.previous)} ayer</Sub>
        </Card>
      );
    case 'active_conversations':
      return (
        <Card id={id} icon="file-tray-outline">
          <Big>{n(d.active_conversations?.current)}</Big>
          <Sub>{n(d.active_conversations?.previous)} nuevas hoy</Sub>
        </Card>
      );
    case 'unanswered': {
      const count = d.unanswered?.count ?? 0;
      const since = d.unanswered?.oldestSince;
      return (
        <Card
          id={id}
          icon={count ? 'alert-circle-outline' : 'checkmark-circle-outline'}
          tone={count ? 'warn' : undefined}
          link={count ? { label: 'Bandeja', to: '/' } : undefined}>
          <Big color={count ? colors.warning : undefined}>{n(count)}</Big>
          <Sub>
            {count && since
              ? `La más antigua espera desde hace ${minutes((now - new Date(since).getTime()) / 60000)}`
              : '¡Nadie esperando!'}
          </Sub>
        </Card>
      );
    }
    case 'messages_today':
      return (
        <Card id={id} icon="chatbox-outline">
          <View style={styles.pair}>
            <View>
              <Big>{n(d.messages_today?.inbound)}</Big>
              <Sub>Recibidos</Sub>
            </View>
            <View>
              <Big>{n(d.messages_today?.outbound)}</Big>
              <Sub>Enviados</Sub>
            </View>
          </View>
        </Card>
      );
    case 'first_response': {
      const v = d.first_response;
      const none = v?.thisWeekAvg == null && v?.lastWeekAvg == null;
      return (
        <Card id={id} icon="time-outline">
          <Big>{minutes(v?.thisWeekAvg)}</Big>
          <Sub>{none ? 'Sin datos aún' : `Semana anterior: ${minutes(v?.lastWeekAvg)}`}</Sub>
        </Card>
      );
    }
    case 'ai_today':
      return (
        <Card id={id} icon="sparkles-outline" link={{ label: 'Agentes IA', to: '/agents' }}>
          <Big>{n(d.ai_today?.replies)}</Big>
          <Sub>respuestas</Sub>
          <Sub>
            Derivadas a humano: {n(d.ai_today?.handovers)} · Tokens: {n(d.ai_today?.tokens)}
          </Sub>
        </Card>
      );
    case 'open_deals':
      return (
        <Card id={id} icon="locate-outline" link={{ label: 'Embudos', to: '/pipelines' }}>
          <Big>{money(d.open_deals?.value ?? 0, cur(d.open_deals?.currency))}</Big>
          <Sub>{n(d.open_deals?.count)} negocios abiertos</Sub>
        </Card>
      );
    case 'tasks_due': {
      const overdue = d.tasks_due?.overdue ?? 0;
      return (
        <Card
          id={id}
          icon="list-outline"
          tone={overdue ? 'warn' : undefined}
          link={{ label: `${n(d.tasks_due?.open)} abiertas en total`, to: '/tasks' }}>
          <View style={styles.pair}>
            <View>
              <Big color={overdue ? colors.warning : undefined}>{n(overdue)}</Big>
              <Sub>Vencidas</Sub>
            </View>
            <View>
              <Big>{n(d.tasks_due?.today)}</Big>
              <Sub>Para hoy</Sub>
            </View>
          </View>
        </Card>
      );
    }
    case 'bookings_today': {
      const upcoming = d.bookings_today?.upcoming ?? [];
      const df = new Intl.DateTimeFormat('es-PE', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      });
      return (
        <Card id={id} icon="calendar-outline">
          <Big>{n(d.bookings_today?.today)} hoy</Big>
          {upcoming.length === 0 ? (
            <Sub>No hay próximas reservas.</Sub>
          ) : (
            upcoming.map((b, i) => (
              <View
                key={b.id}
                style={[
                  styles.listRow,
                  i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                ]}>
                <Text numberOfLines={1} style={styles.flex}>
                  {b.customer_name || '—'}
                  <Text muted>{b.service || b.product ? ` · ${b.service || b.product}` : ''}</Text>
                </Text>
                <Text variant="caption" muted>
                  {df.format(new Date(`${b.date}T00:00:00Z`))} {b.time}
                </Text>
              </View>
            ))
          )}
        </Card>
      );
    }
    case 'orders_today': {
      const pending = d.orders_today?.pending ?? 0;
      return (
        <Card
          id={id}
          icon="bag-handle-outline"
          link={pending ? { label: `${n(pending)} pendientes de confirmar`, to: '/orders' } : undefined}>
          <Big>{n(d.orders_today?.today)}</Big>
          <Sub>{money(d.orders_today?.revenue ?? 0, cur(d.orders_today?.currency))}</Sub>
        </Card>
      );
    }
    case 'hot_leads':
      return (
        <Card id={id} icon="flame-outline">
          <Big>{n(d.hot_leads?.hot)}</Big>
          <Sub>
            {n(d.hot_leads?.warm)} tibios · {n(d.hot_leads?.qualifiedWeek)} calificados esta semana
          </Sub>
        </Card>
      );
    case 'channel_breakdown': {
      const rows = d.channel_breakdown ?? [];
      const max = Math.max(1, ...rows.map((r) => r.conversations));
      return (
        <Card id={id} icon="git-network-outline">
          {rows.length === 0 ? (
            <Sub>Sin conversaciones hoy.</Sub>
          ) : (
            rows.map((r) => (
              <View key={r.type} style={styles.barBlock}>
                <View style={styles.listRow}>
                  <ChannelIcon type={r.type} size={18} />
                  <Text style={styles.flex}>{channelLabel(r.type)}</Text>
                  <Text variant="caption" muted>
                    {n(r.conversations)} conversaciones
                  </Text>
                </View>
                <Bar pct={r.conversations / max} />
              </View>
            ))
          )}
        </Card>
      );
    }
    default:
      return null;
  }
}

function Bar({ pct, color }: { pct: number; color?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
      <View
        style={[
          styles.fill,
          { width: `${Math.max(0, Math.min(1, pct)) * 100}%`, backgroundColor: color ?? colors.primary },
        ]}
      />
    </View>
  );
}

// ---- Widgets that load their own data --------------------------------------------

function TokensWidget() {
  const { colors } = useTheme();
  const status = useBillingStatus();
  const s = status.data;
  const depleted = !!s?.enforce && !!s.depleted;
  const low = !!s?.enforce && !!s.low;
  // Read only: plans and payments live on the web (store rules), so no "Ver plan" button here.
  return (
    <Card id="tokens" icon="logo-bitcoin" tone={depleted ? 'danger' : low ? 'warn' : undefined}>
      {!s ? (
        <Loading />
      ) : (
        <>
          <Big color={depleted ? colors.danger : undefined}>{n(s.balance)}</Big>
          <Sub>
            {depleted
              ? 'Sin tokens: la IA está en pausa'
              : low
                ? 'Quedan pocos tokens'
                : `≈ ${n(Math.floor(s.balance / Math.max(1, s.reply_cost)))} respuestas de IA`}
          </Sub>
          {s.next_expiry ? (
            <Sub>
              {n(s.next_expiry.credits)} {s.next_expiry.renews ? 'se renuevan' : 'vencen'} el{' '}
              {new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(
                new Date(s.next_expiry.at),
              )}
            </Sub>
          ) : null}
        </>
      )}
    </Card>
  );
}

const CHANNEL_TYPES = ['whatsapp', 'instagram', 'messenger', 'telegram', 'webchat'];

function ConnectedAccountsWidget() {
  const { colors } = useTheme();
  const channels = useChannels();
  const list = channels.data?.channels ?? [];
  const tiktok = !!channels.data?.features?.tiktok || !!channels.data?.features?.tiktokConnect;
  const types = tiktok ? [...CHANNEL_TYPES, 'tiktok'] : CHANNEL_TYPES;
  return (
    <Card id="connected_accounts" icon="link-outline">
      {!channels.data ? (
        <Loading />
      ) : (
        types.map((type) => {
          const mine = list.filter((c) => c.type === type);
          const state = !mine.length
            ? 'none'
            : mine.some((c) => c.status === 'connected')
              ? 'connected'
              : mine[0].status === 'error'
                ? 'error'
                : 'disconnected';
          const label = {
            none: 'No conectado',
            connected: 'Conectado',
            error: 'Con error',
            disconnected: 'Desconectado',
          }[state];
          const color = {
            none: colors.textMuted,
            connected: colors.primary,
            error: colors.danger,
            disconnected: colors.warning,
          }[state];
          const names = mine.map((c) => c.display_handle || c.name);
          return (
            <View key={type} style={[styles.account, { borderColor: colors.border }]}>
              <ChannelIcon type={type} size={22} />
              <View style={styles.flex}>
                <Text variant="label">{channelLabel(type)}</Text>
                {names.length ? (
                  <Text variant="caption" muted numberOfLines={1}>
                    {names.slice(0, 2).join(', ')}
                    {names.length > 2 ? ` +${names.length - 2} más` : ''}
                  </Text>
                ) : null}
              </View>
              <View style={[styles.badge, { backgroundColor: `${color}22` }]}>
                <Text variant="caption" color={color} style={styles.bold}>
                  {label}
                </Text>
              </View>
            </View>
          );
        })
      )}
    </Card>
  );
}

function MetaFreeRepliesWidget() {
  const { colors } = useTheme();
  const usage = useMetaUsage();
  const d = usage.data;
  return (
    <Card id="meta_free_replies" icon="logo-whatsapp">
      {!d ? (
        <Loading />
      ) : d.numbers.length === 0 ? (
        <Sub>No tienes números de WhatsApp conectados.</Sub>
      ) : (
        d.numbers.map((x) => {
          const pct = Math.min(1, x.estimate.freeUsed / Math.max(1, d.freePerNumber));
          const over = x.estimate.billableService > 0;
          return (
            <View key={x.channelId} style={styles.barBlock}>
              <View style={styles.listRow}>
                <Text numberOfLines={1} style={styles.flex}>
                  {x.name}
                </Text>
                <Text variant="caption" color={over ? colors.danger : colors.textMuted}>
                  {n(x.estimate.freeUsed)} de {n(d.freePerNumber)}
                </Text>
              </View>
              <Bar pct={pct} color={over ? colors.danger : pct >= 0.8 ? colors.warning : undefined} />
            </View>
          );
        })
      )}
    </Card>
  );
}

function ConversationsChartWidget() {
  const { colors } = useTheme();
  const [range, setRange] = useState<'7' | '30' | '90'>('30');
  const series = useDashboardSection<SeriesPoint[]>('series', 'series', { range });
  const points = series.data ?? [];
  const max = Math.max(1, ...points.map((p) => Math.max(p.incoming, p.outgoing)));
  const totalIn = points.reduce((s, p) => s + p.incoming, 0);
  const totalOut = points.reduce((s, p) => s + p.outgoing, 0);
  const fmt = (day: string) =>
    new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
      new Date(`${day}T00:00:00Z`),
    );
  return (
    <Card id="conversations_chart" icon="stats-chart-outline">
      <Segmented
        value={range}
        onChange={setRange}
        options={[
          { value: '7', label: '7 días' },
          { value: '30', label: '30 días' },
          { value: '90', label: '90 días' },
        ]}
      />
      {series.isPending ? (
        <Loading />
      ) : (
        <>
          <View style={styles.legend}>
            <Legend color={colors.primary} label={`Recibidos ${n(totalIn)}`} />
            <Legend color={colors.textMuted} label={`Enviados ${n(totalOut)}`} />
          </View>
          <View
            style={styles.chart}
            accessible
            accessibilityLabel={`${n(totalIn)} mensajes recibidos y ${n(totalOut)} enviados en ${range} días`}>
            {points.map((p) => (
              <View key={p.day} style={styles.column}>
                <View
                  style={[styles.colBar, { height: `${(p.incoming / max) * 100}%`, backgroundColor: colors.primary }]}
                />
                <View
                  style={[styles.colBar, { height: `${(p.outgoing / max) * 100}%`, backgroundColor: colors.textMuted }]}
                />
              </View>
            ))}
          </View>
          {points.length ? (
            <View style={styles.listRow}>
              <Sub>{fmt(points[0].day)}</Sub>
              <View style={styles.flex} />
              <Sub>{fmt(points[points.length - 1].day)}</Sub>
            </View>
          ) : null}
        </>
      )}
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text variant="caption" muted>
        {label}
      </Text>
    </View>
  );
}

function PipelineWidget() {
  const { workspace } = useSession();
  const data = useDashboardSection<PipelineDonut>('pipeline', 'pipeline');
  const d = data.data;
  const stages = d?.stages ?? [];
  const max = Math.max(1, ...stages.map((s) => s.totalValue));
  const currency = workspace?.currency || 'PEN';
  return (
    <Card id="pipeline_chart" icon="pie-chart-outline" link={{ label: 'Embudos', to: '/pipelines' }}>
      {!d ? (
        <Loading />
      ) : stages.length === 0 ? (
        <Sub>Aún no hay negocios abiertos.</Sub>
      ) : (
        <>
          <Big>{money(d.totalValue, currency)}</Big>
          {stages.map((s) => (
            <View key={s.id} style={styles.barBlock}>
              <View style={styles.listRow}>
                <View style={[styles.dot, { backgroundColor: s.color }]} />
                <Text numberOfLines={1} style={styles.flex}>
                  {s.name} · {n(s.dealCount)}
                </Text>
                <Text variant="caption" muted>
                  {money(s.totalValue, currency)}
                </Text>
              </View>
              <Bar pct={s.totalValue / max} color={s.color} />
            </View>
          ))}
        </>
      )}
    </Card>
  );
}

const DAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

function ResponseTimeWidget() {
  const { colors } = useTheme();
  const data = useDashboardSection<ResponseTime>('response-time', 'responseTime');
  const d = data.data;
  const max = Math.max(1, ...(d?.buckets ?? []).map((b) => b.avgMinutes ?? 0));
  return (
    <Card id="response_time_chart" icon="timer-outline">
      {!d ? (
        <Loading />
      ) : (
        <>
          <Big>{minutes(d.thisWeekAvg)}</Big>
          <Sub>Semana anterior: {minutes(d.lastWeekAvg)}</Sub>
          <View style={styles.chartWeek}>
            {DAYS.map((label, dow) => {
              const b = d.buckets.find((x) => x.dow === dow);
              const v = b?.avgMinutes ?? null;
              return (
                <View key={label} style={styles.weekCol} accessible accessibilityLabel={`${label}: ${minutes(v)}`}>
                  <Text variant="caption" muted numberOfLines={1}>
                    {v === null ? '—' : v < 60 ? `${Math.round(v)}m` : `${Math.round(v / 60)}h`}
                  </Text>
                  <View style={styles.weekTrack}>
                    <View
                      style={[styles.colBar, { height: `${((v ?? 0) / max) * 100}%`, backgroundColor: colors.primary }]}
                    />
                  </View>
                  <Text variant="caption" muted>
                    {label}
                  </Text>
                </View>
              );
            })}
          </View>
        </>
      )}
    </Card>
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

function ActivityWidget() {
  const { colors } = useTheme();
  const data = useDashboardSection<ActivityItem[]>('activity', 'activity', { limit: '20' });
  const items = data.data;
  return (
    <Card id="activity" icon="pulse-outline">
      {!items ? (
        <Loading />
      ) : items.length === 0 ? (
        <Sub>Todavía no hay actividad.</Sub>
      ) : (
        items.map((a, i) => {
          const to = target(a.href);
          return (
            <Pressable
              key={a.id}
              disabled={!to}
              onPress={() => to && router.push(to)}
              style={({ pressed }) => [
                styles.listRow,
                styles.activity,
                i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                pressed && { opacity: 0.6 },
              ]}>
              <View style={styles.flex}>
                <Text numberOfLines={2}>{a.text}</Text>
                <Sub>{listTime(a.at)}</Sub>
              </View>
              {to ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
            </Pressable>
          );
        })
      )}
    </Card>
  );
}

const ACTIONS: { label: string; icon: Icon; to: Href }[] = [
  { label: 'Nuevo contacto', icon: 'person-add-outline', to: '/contacts' },
  { label: 'Nuevo negocio', icon: 'briefcase-outline', to: '/pipelines' },
  { label: 'Nueva tarea', icon: 'checkbox-outline', to: '/tasks' },
];

function QuickActionsWidget() {
  const { colors } = useTheme();
  return (
    <Card id="quick_actions" icon="flash-outline">
      <View style={styles.actions}>
        {ACTIONS.map((a) => (
          <Pressable
            key={a.label}
            onPress={() => router.navigate(a.to)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.action,
              { borderColor: colors.border, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' },
            ]}>
            <Ionicons name={a.icon} size={22} color={colors.primary} />
            <Text variant="caption" style={styles.center}>
              {a.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  bold: { fontFamily: fonts.semibold },
  card: { flex: 1, borderWidth: 1, borderRadius: radius.lg, padding: 14, gap: 8 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cardIcon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cardBody: { gap: 4, flexGrow: 1 },
  big: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32 },
  loading: { paddingVertical: 12 },
  pair: { flexDirection: 'row', gap: 20 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  activity: { paddingVertical: 8 },
  barBlock: { gap: 2 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  account: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: radius.md, padding: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill },
  legend: { flexDirection: 'row', gap: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  chart: { height: 120, flexDirection: 'row', alignItems: 'flex-end', gap: 1 },
  column: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'flex-end', gap: 1 },
  colBar: { flex: 1, minHeight: 1, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  chartWeek: { flexDirection: 'row', gap: 6, marginTop: 8 },
  weekCol: { flex: 1, alignItems: 'center', gap: 4 },
  weekTrack: { height: 90, width: '70%', flexDirection: 'row', alignItems: 'flex-end' },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.md, paddingVertical: 12 },
});
