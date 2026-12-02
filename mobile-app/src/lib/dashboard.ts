// Dashboard widget catalog, mirrored from the web (../src/lib/dashboard/widgets.ts
// and ../src/i18n/messages/es/dashboard.json). The layout itself is stored on the
// server per user and business (GET/PUT /api/dashboard/layout), shared with the web.

export const WIDGET_IDS = [
  'tokens',
  'connected_accounts',
  'conversations_handled',
  'new_leads',
  'active_conversations',
  'unanswered',
  'messages_today',
  'first_response',
  'ai_today',
  'open_deals',
  'tasks_due',
  'bookings_today',
  'orders_today',
  'hot_leads',
  'meta_free_replies',
  'channel_breakdown',
  'conversations_chart',
  'pipeline_chart',
  'response_time_chart',
  'activity',
  'quick_actions',
] as const;
export type WidgetId = (typeof WIDGET_IDS)[number];

export type WidgetCategory = 'account' | 'attention' | 'sales' | 'ai' | 'team';

export interface WidgetDef {
  /** sm = half width on a phone; md / lg = full width. */
  size: 'sm' | 'md' | 'lg';
  category: WidgetCategory;
  title: string;
  desc: string;
  admin?: boolean;
  requires?: 'bookings' | 'orders';
  industry?: string;
}

export const WIDGETS: Record<WidgetId, WidgetDef> = {
  tokens: {
    size: 'sm',
    category: 'account',
    admin: true,
    title: 'Tokens de IA',
    desc: 'Saldo de créditos y cuándo vencen.',
  },
  connected_accounts: {
    size: 'md',
    category: 'account',
    title: 'Cuentas conectadas',
    desc: 'Tus canales de WhatsApp, Instagram, Messenger y chat web, conectados o no.',
  },
  conversations_handled: {
    size: 'sm',
    category: 'attention',
    title: 'Conversaciones atendidas hoy',
    desc: 'Conversaciones respondidas hoy, por la IA y por tu equipo.',
  },
  new_leads: {
    size: 'sm',
    category: 'sales',
    title: 'Nuevos leads hoy',
    desc: 'Contactos nuevos que escribieron hoy.',
  },
  active_conversations: {
    size: 'sm',
    category: 'attention',
    title: 'Conversaciones activas',
    desc: 'Conversaciones abiertas o pendientes ahora.',
  },
  unanswered: {
    size: 'sm',
    category: 'attention',
    title: 'Sin responder',
    desc: 'Clientes esperando una respuesta ahora mismo.',
  },
  messages_today: {
    size: 'sm',
    category: 'attention',
    title: 'Mensajes hoy',
    desc: 'Mensajes recibidos y enviados hoy.',
  },
  first_response: {
    size: 'sm',
    category: 'team',
    title: 'Tiempo de primera respuesta',
    desc: 'Promedio de esta semana frente a la anterior.',
  },
  ai_today: {
    size: 'sm',
    category: 'ai',
    title: 'IA hoy',
    desc: 'Respuestas de tus agentes, derivaciones a humanos y tokens usados hoy.',
  },
  open_deals: {
    size: 'sm',
    category: 'sales',
    title: 'Negocios abiertos',
    desc: 'Valor de las oportunidades abiertas en tus embudos.',
  },
  tasks_due: { size: 'sm', category: 'team', title: 'Mis tareas', desc: 'Tus tareas vencidas y para hoy.' },
  bookings_today: {
    size: 'md',
    category: 'sales',
    requires: 'bookings',
    title: 'Agenda de hoy',
    desc: 'Reservas de hoy y las próximas citas.',
  },
  orders_today: {
    size: 'sm',
    category: 'sales',
    requires: 'orders',
    title: 'Pedidos hoy',
    desc: 'Pedidos de hoy, lo vendido y los pendientes.',
  },
  hot_leads: {
    size: 'sm',
    category: 'sales',
    industry: 'real_estate',
    title: 'Leads calientes',
    desc: 'Interesados listos para comprar o alquilar.',
  },
  meta_free_replies: {
    size: 'md',
    category: 'account',
    admin: true,
    title: 'Respuestas gratis de WhatsApp',
    desc: 'Cuántas de las 1.000 respuestas gratis del mes usó cada número.',
  },
  channel_breakdown: {
    size: 'md',
    category: 'attention',
    title: 'Conversaciones por canal hoy',
    desc: 'De qué canales llegan los clientes hoy.',
  },
  conversations_chart: {
    size: 'lg',
    category: 'attention',
    title: 'Conversaciones en el tiempo',
    desc: 'Mensajes recibidos y enviados por día.',
  },
  pipeline_chart: {
    size: 'md',
    category: 'sales',
    title: 'Embudo de ventas',
    desc: 'Valor de los negocios abiertos por etapa.',
  },
  response_time_chart: {
    size: 'lg',
    category: 'team',
    title: 'Tiempo de respuesta por día',
    desc: 'Promedio de primera respuesta por día de la semana.',
  },
  activity: { size: 'lg', category: 'team', title: 'Actividad reciente', desc: 'Lo último que pasó en tu cuenta.' },
  quick_actions: {
    size: 'lg',
    category: 'team',
    title: 'Acciones rápidas',
    desc: 'Atajos para crear contactos, negocios y tareas.',
  },
};

export const CATEGORIES: { id: WidgetCategory; label: string }[] = [
  { id: 'account', label: 'Cuenta' },
  { id: 'attention', label: 'Atención' },
  { id: 'sales', label: 'Ventas' },
  { id: 'ai', label: 'Inteligencia artificial' },
  { id: 'team', label: 'Equipo' },
];

/** Simple number widgets served together by GET /api/dashboard/widgets. */
export const KPI_WIDGETS: WidgetId[] = [
  'conversations_handled',
  'new_leads',
  'active_conversations',
  'unanswered',
  'messages_today',
  'first_response',
  'ai_today',
  'open_deals',
  'tasks_due',
  'bookings_today',
  'orders_today',
  'hot_leads',
  'channel_breakdown',
];

export interface WidgetContext {
  isAdmin: boolean;
  modules: { bookings?: boolean; orders?: boolean };
  industry: string | null | undefined;
}

export function widgetAvailable(id: WidgetId, ctx: WidgetContext): boolean {
  const w = WIDGETS[id];
  if (!w) return false;
  if (w.admin && !ctx.isAdmin) return false;
  if (w.requires && !ctx.modules[w.requires]) return false;
  if (w.industry && w.industry !== ctx.industry) return false;
  return true;
}

/** Ids of the KPI widgets in a layout, sorted (stable query key). */
export function kpiIds(layout: readonly WidgetId[]): WidgetId[] {
  return layout.filter((id) => KPI_WIDGETS.includes(id)).sort();
}

/** Swap a widget with its neighbour; out of range leaves the layout as is. */
export function moveWidget(layout: readonly WidgetId[], id: WidgetId, dir: -1 | 1): WidgetId[] {
  const i = layout.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= layout.length) return [...layout];
  const next = [...layout];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
