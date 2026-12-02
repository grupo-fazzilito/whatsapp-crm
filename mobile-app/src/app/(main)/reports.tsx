import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { PickerRow } from '@/components/picker-row';
import { ChannelIcon } from '@/components/ui/channel-icon';
import { Row, Section } from '@/components/ui/section';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { api, ApiError } from '@/lib/api';
import { money, ORDER_STATUS_LABELS } from '@/lib/labels';
import type { OrderStatus } from '@/lib/types';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

type Preset = 'today' | '7d' | '30d' | 'month';
const PRESETS: { value: Preset; label: string }[] = [
  { value: 'today', label: 'Hoy' },
  { value: '7d', label: '7 días' },
  { value: '30d', label: '30 días' },
  { value: 'month', label: 'Este mes' },
];
const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const BOOKING_STATUS: Record<string, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  completed: 'Completada',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
};

/** Subset of ../src/lib/reports/types.ts ReportPayload the app shows (no internal AI cost). */
interface Report {
  scope: 'workspace' | 'personal';
  generatedAt: string;
  range: { fromDate: string; toDate: string; timeZone: string };
  settings: { slaMinutes: number; currency: string };
  options: {
    channels: { id: string; name: string; type: string }[];
    agents: { id: string; name: string }[];
    teams: { id: string; name: string }[] | null;
  };
  truncated: boolean;
  attention: {
    conversationsStarted: number;
    sessions: number;
    answered: number;
    unansweredSessions: number;
    answeredByBot: number;
    answeredByAgent: number;
    medianFirstResponseMs: number | null;
    p90FirstResponseMs: number | null;
    medianHumanResponseMs: number | null;
    slaEligible: number;
    withinSla: number;
    slaRate: number | null;
    resolution: { resolved: number; medianMs: number | null; p90Ms: number | null };
    unansweredNow: {
      count: number;
      oldestSince: string | null;
      waiting: {
        conversationId: string;
        since: string;
        contact: string | null;
        channelName: string | null;
        assignee: string | null;
      }[];
    };
  };
  volume: {
    totals: { inbound: number; agent: number; bot: number };
    byDay: { day: string; inbound: number; agent: number; bot: number }[];
    byChannel: {
      channelId: string | null;
      name: string;
      type: string | null;
      inbound: number;
      agent: number;
      bot: number;
      conversations: number;
    }[];
    heatmap: number[][];
  };
  team: {
    agents: {
      userId: string;
      name: string;
      conversations: number;
      messages: number;
      medianFirstResponseMs: number | null;
      resolved: number;
      open: number;
      pending: number;
    }[];
    mix: {
      agentReplies: number;
      botReplies: number;
      aiOnly: number;
      humanOnly: number;
      both: number;
      noReply: number;
      handedOver: number;
    };
  };
  ai: {
    agents: {
      aiAgentId: string | null;
      name: string;
      replies: number;
      conversations: number;
      handovers: number;
      handoverRate: number | null;
    }[];
  } | null;
  calls?: { total: number; answered: number; missed: number; rejected: number; talkSeconds: number };
  sales: {
    modules: { orders: boolean; bookings: boolean };
    ordersByStatus: { status: string; count: number }[];
    ordersCount: number;
    revenue: number;
    bookingsByStatus: { status: string; count: number }[];
    conversion: { activeConversations: number; withOrder: number; rate: number | null };
  } | null;
}

const ERRORS: Record<string, string> = {
  invalid_range: 'El rango de fechas no es válido (máximo 366 días).',
  invalid_filter: 'El filtro elegido ya no existe. Quítalo e inténtalo de nuevo.',
};

const n = (x: number) => x.toLocaleString('es-PE');
const pct = (r: number | null) => (r == null ? '—' : `${Math.round(r * 100)} %`);
function duration(ms: number | null): string {
  if (ms == null) return '—';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ${m % 60} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}

/** Web /reports (admins: whole business; agents: «Mi desempeño»). */
export default function ReportsScreen() {
  const { colors } = useTheme();
  const isAdmin = useSession().can('admin');
  const [preset, setPreset] = useState<Preset>('7d');
  const [channel, setChannel] = useState('');
  const [agent, setAgent] = useState('');
  const [team, setTeam] = useState('');

  const params = new URLSearchParams({ preset });
  if (channel) params.set('channel', channel);
  if (agent) params.set('agent', agent);
  if (team) params.set('team', team);
  const q = useQuery({
    queryKey: ['reports', params.toString()],
    queryFn: () => api<Report>(`/api/reports?${params.toString()}`),
    placeholderData: (prev) => prev,
  });
  const r = q.data;

  const header = (
    <View style={styles.gap}>
      <Text muted>
        {isAdmin
          ? 'Cómo atiende tu equipo: tiempos de respuesta, volumen por canal y hora, desempeño por agente, uso de la IA y ventas.'
          : 'Tus conversaciones: tiempos de respuesta, volumen y carga actual.'}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {PRESETS.map((p) => (
          <Chip key={p.value} label={p.label} on={p.value === preset} onPress={() => setPreset(p.value)} />
        ))}
      </ScrollView>
      {r && r.scope === 'workspace' ? (
        <Section title="Filtros">
          <PickerRow
            label="Canal"
            value={channel}
            options={[
              { value: '', label: 'Todos los canales' },
              ...r.options.channels.map((c) => ({ value: c.id, label: c.name })),
            ]}
            onChange={setChannel}
          />
          <PickerRow
            label="Agente"
            value={agent}
            options={[
              { value: '', label: 'Todos los agentes' },
              ...r.options.agents.map((a) => ({ value: a.id, label: a.name })),
            ]}
            onChange={setAgent}
            last={!r.options.teams?.length}
          />
          {r.options.teams?.length ? (
            <PickerRow
              label="Equipo"
              value={team}
              options={[
                { value: '', label: 'Todos los equipos' },
                ...r.options.teams.map((t) => ({ value: t.id, label: t.name })),
              ]}
              onChange={setTeam}
              last
            />
          ) : null}
        </Section>
      ) : null}
    </View>
  );

  if (q.isPending)
    return (
      <View style={[styles.flex, styles.pad, { backgroundColor: colors.background }]}>
        {header}
        <StateView loading />
      </View>
    );
  if (q.isError || !r) {
    const code = q.error instanceof ApiError ? (q.error.body as { error?: string } | null)?.error : undefined;
    return (
      <View style={[styles.flex, styles.pad, { backgroundColor: colors.background }]}>
        {header}
        <StateView
          icon="cloud-offline-outline"
          title={(code && ERRORS[code]) || 'No se pudo cargar el reporte. Inténtalo de nuevo.'}
          action={{ title: 'Reintentar', onPress: () => q.refetch() }}
        />
      </View>
    );
  }

  const a = r.attention;
  const v = r.volume;
  const maxDay = Math.max(1, ...v.byDay.map((d) => d.inbound + d.agent + d.bot));
  let peak = { dow: 0, hour: 0, count: 0 };
  v.heatmap.forEach((row, dow) =>
    row.forEach((c, hour) => {
      if (c > peak.count) peak = { dow, hour, count: c };
    }),
  );
  const mix = r.team.mix;
  const mixTotal = mix.aiOnly + mix.both + mix.humanOnly + mix.noReply;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={q.isRefetching}
          onRefresh={() => void q.refetch()}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }>
      {header}
      <Text variant="caption" muted>
        {r.range.fromDate === r.range.toDate ? r.range.fromDate : `${r.range.fromDate} – ${r.range.toDate}`} · zona
        horaria {r.range.timeZone}
      </Text>
      {r.truncated ? (
        <Text variant="caption" color={colors.danger}>
          El periodo tiene demasiados mensajes: los tiempos de respuesta se calcularon con los primeros 100 000.
        </Text>
      ) : null}

      <Title text="Atención" />
      <View style={styles.grid}>
        <Kpi
          label="Conversaciones nuevas"
          value={n(a.conversationsStarted)}
          sub={`${n(a.sessions)} sesiones de atención`}
        />
        <Kpi
          label="Primera respuesta (mediana)"
          value={duration(a.medianFirstResponseMs)}
          sub={`P90: ${duration(a.p90FirstResponseMs)}`}
        />
        <Kpi label="Primera respuesta humana" value={duration(a.medianHumanResponseMs)} />
        <Kpi
          label={`Respondidas en ≤ ${r.settings.slaMinutes} min`}
          value={pct(a.slaRate)}
          sub={`${n(a.withinSla)} de ${n(a.slaEligible)} sesiones`}
        />
        <Kpi
          label="Sesiones respondidas"
          value={n(a.answered)}
          sub={`${n(a.answeredByBot)} por IA · ${n(a.answeredByAgent)} por personas`}
        />
        <Kpi label="Sesiones sin respuesta" value={n(a.unansweredSessions)} />
        <Kpi
          label="Tiempo de resolución"
          value={duration(a.resolution.medianMs)}
          sub={`P90: ${duration(a.resolution.p90Ms)} · ${n(a.resolution.resolved)} resueltas`}
        />
        <Kpi label="Esperando respuesta ahora" value={n(a.unansweredNow.count)} danger={a.unansweredNow.count > 0} />
      </View>
      {a.unansweredNow.waiting.length ? (
        <Section title="Esperando respuesta ahora">
          {a.unansweredNow.waiting.map((w, i) => (
            <Row
              key={w.conversationId}
              label={w.contact || 'Sin nombre'}
              value={`${w.channelName ?? 'Sin canal'} · ${w.assignee ?? 'Sin asignar'} · hace ${duration(new Date(r.generatedAt).getTime() - new Date(w.since).getTime())}`}
              onPress={() => router.push({ pathname: '/conversation/[id]', params: { id: w.conversationId } })}
              last={i === a.unansweredNow.waiting.length - 1}
            />
          ))}
        </Section>
      ) : null}

      <Title text="Volumen" />
      <View style={styles.grid}>
        <Kpi label="Recibidos" value={n(v.totals.inbound)} />
        <Kpi label="Enviados por personas" value={n(v.totals.agent)} />
        <Kpi label="Enviados por IA" value={n(v.totals.bot)} />
        <Kpi
          label="Hora más ocupada"
          value={peak.count ? `${DAYS[peak.dow]} ${peak.hour}:00` : '—'}
          sub={peak.count ? `${n(peak.count)} mensajes recibidos` : undefined}
        />
      </View>
      {v.byDay.length > 1 ? (
        <Section title="Mensajes por día">
          <View style={styles.chart}>
            {v.byDay.map((d) => {
              const total = d.inbound + d.agent + d.bot;
              return (
                <View
                  key={d.day}
                  style={styles.barCol}
                  accessibilityLabel={`${d.day}: ${d.inbound} recibidos, ${d.agent + d.bot} enviados`}>
                  <View style={[styles.bar, { height: `${(total / maxDay) * 100}%` }]}>
                    <View style={{ flex: d.bot, backgroundColor: '#8b5cf6' }} />
                    <View style={{ flex: d.agent, backgroundColor: '#3b82f6' }} />
                    <View style={{ flex: d.inbound, backgroundColor: colors.primary }} />
                  </View>
                </View>
              );
            })}
          </View>
          <View style={styles.legend}>
            <Legend color={colors.primary} label="Recibidos" />
            <Legend color="#3b82f6" label="Personas" />
            <Legend color="#8b5cf6" label="IA" />
          </View>
        </Section>
      ) : null}
      {v.byChannel.length ? (
        <Section title="Por canal">
          {v.byChannel.map((c, i) => (
            <View
              key={c.channelId ?? i}
              style={[
                styles.line,
                i < v.byChannel.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                },
              ]}>
              <ChannelIcon type={c.type} />
              <View style={styles.flex}>
                <Text numberOfLines={1}>{c.name || 'Sin canal'}</Text>
                <Text variant="caption" muted>
                  {n(c.conversations)} conversaciones · {n(c.inbound)} recibidos · {n(c.agent + c.bot)} enviados
                </Text>
              </View>
            </View>
          ))}
        </Section>
      ) : null}

      <Title text={r.scope === 'personal' ? 'Mi desempeño' : 'Equipo'} />
      {r.scope === 'workspace' && mixTotal > 0 ? (
        <Section title="Quién atendió cada conversación">
          <Row label="Solo IA" right={<Text variant="label">{n(mix.aiOnly)}</Text>} />
          <Row label="IA y luego personas" right={<Text variant="label">{n(mix.both)}</Text>} />
          <Row label="Solo personas" right={<Text variant="label">{n(mix.humanOnly)}</Text>} />
          <Row label="Sin respuesta" right={<Text variant="label">{n(mix.noReply)}</Text>} last />
        </Section>
      ) : null}
      {r.team.agents.length === 0 ? (
        <Text muted>Ningún agente respondió en este periodo.</Text>
      ) : (
        r.team.agents.map((ag) => (
          <View key={ag.userId} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text variant="bodyStrong">{ag.name || 'Exmiembro'}</Text>
            <View style={styles.stats}>
              <Stat label="Atendidas" value={n(ag.conversations)} />
              <Stat label="Mensajes" value={n(ag.messages)} />
              <Stat label="1.ª respuesta" value={duration(ag.medianFirstResponseMs)} />
              <Stat label="Resueltas" value={n(ag.resolved)} />
              <Stat label="Abiertas" value={n(ag.open)} />
              <Stat label="Pendientes" value={n(ag.pending)} />
            </View>
          </View>
        ))
      )}

      {r.ai && r.ai.agents.length ? (
        <>
          <Title text="IA" />
          {r.ai.agents.map((ai, i) => (
            <View
              key={ai.aiAgentId ?? i}
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text variant="bodyStrong">{ai.aiAgentId ? ai.name : 'Sin agente (seguimientos, pruebas)'}</Text>
              <View style={styles.stats}>
                <Stat label="Respuestas" value={n(ai.replies)} />
                <Stat label="Conversaciones" value={n(ai.conversations)} />
                <Stat label="Derivaciones" value={n(ai.handovers)} />
                <Stat label="Tasa de derivación" value={pct(ai.handoverRate)} />
              </View>
            </View>
          ))}
        </>
      ) : null}

      {r.calls && r.calls.total ? (
        <>
          <Title text="Llamadas de WhatsApp" />
          <View style={styles.grid}>
            <Kpi label="Llamadas" value={n(r.calls.total)} />
            <Kpi label="Atendidas" value={n(r.calls.answered)} />
            <Kpi label="Perdidas" value={n(r.calls.missed)} danger={r.calls.missed > 0} />
            <Kpi label="Tiempo hablado" value={duration(r.calls.talkSeconds * 1000)} />
          </View>
        </>
      ) : null}

      {r.sales ? (
        <>
          <Title text="Ventas" />
          <View style={styles.grid}>
            {r.sales.modules.orders ? (
              <>
                <Kpi label="Pedidos" value={n(r.sales.ordersCount)} />
                <Kpi
                  label="Ventas"
                  value={money(r.sales.revenue, r.settings.currency)}
                  sub="Total de pedidos no cancelados"
                />
                <Kpi
                  label="Conversión a pedido"
                  value={pct(r.sales.conversion.rate)}
                  sub={`${n(r.sales.conversion.withOrder)} de ${n(r.sales.conversion.activeConversations)} conversaciones`}
                />
              </>
            ) : null}
            {r.sales.modules.bookings ? (
              <Kpi label="Reservas" value={n(r.sales.bookingsByStatus.reduce((s, b) => s + b.count, 0))} />
            ) : null}
          </View>
          {r.sales.modules.orders && r.sales.ordersByStatus.length ? (
            <Section title="Pedidos por estado">
              {r.sales.ordersByStatus.map((s, i) => (
                <Row
                  key={s.status}
                  label={ORDER_STATUS_LABELS[s.status as OrderStatus] ?? s.status}
                  right={<Text variant="label">{n(s.count)}</Text>}
                  last={i === r.sales!.ordersByStatus.length - 1}
                />
              ))}
            </Section>
          ) : null}
          {r.sales.modules.bookings && r.sales.bookingsByStatus.length ? (
            <Section title="Reservas por estado">
              {r.sales.bookingsByStatus.map((s, i) => (
                <Row
                  key={s.status}
                  label={BOOKING_STATUS[s.status] ?? s.status}
                  right={<Text variant="label">{n(s.count)}</Text>}
                  last={i === r.sales!.bookingsByStatus.length - 1}
                />
              ))}
            </Section>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

function Title({ text }: { text: string }) {
  return (
    <Text variant="heading" accessibilityRole="header" style={styles.title}>
      {text}
    </Text>
  );
}

function Kpi({ label, value, sub, danger }: { label: string; value: string; sub?: string; danger?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.kpi, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text variant="caption" muted numberOfLines={2}>
        {label}
      </Text>
      <Text variant="heading" color={danger ? colors.danger : colors.text}>
        {value}
      </Text>
      {sub ? (
        <Text variant="caption" muted numberOfLines={2}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="label" style={styles.bold}>
        {value}
      </Text>
      <Text variant="caption" muted>
        {label}
      </Text>
    </View>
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

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[
        styles.chip,
        {
          borderColor: on ? colors.primary : colors.border,
          backgroundColor: on ? `${colors.primary}22` : 'transparent',
        },
      ]}>
      <Text variant="label" color={on ? colors.primary : colors.text}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 16, gap: 12 },
  gap: { gap: 12 },
  bold: { fontFamily: fonts.semibold },
  content: { padding: 16, gap: 12, paddingBottom: 48 },
  chips: { gap: 8 },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  title: { marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: {
    flexBasis: '45%',
    flexGrow: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    padding: 12,
    gap: 2,
  },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 140, gap: 2, padding: 14 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderTopLeftRadius: 3, borderTopRightRadius: 3, overflow: 'hidden', minHeight: 1 },
  legend: { flexDirection: 'row', gap: 14, paddingHorizontal: 14, paddingBottom: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, padding: 14, gap: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  stat: { width: '33%' },
});
