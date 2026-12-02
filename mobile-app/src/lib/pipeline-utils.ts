// Pure helpers of the web pipelines (no network), shared by the screens and the node tests.

export const STAGE_COLORS = [
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#f43f5e',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#06b6d4',
] as const;

/** Stages a new pipeline starts with (same as the web). */
export const DEFAULT_STAGES = [
  { name: 'Nuevo lead', color: '#3b82f6' },
  { name: 'Calificado', color: '#eab308' },
  { name: 'Propuesta enviada', color: '#f97316' },
  { name: 'Negociación', color: '#8b5cf6' },
  { name: 'Ganado', color: '#22c55e' },
];

/** Facts that move a deal to a stage by themselves (../src/lib/crm/stage-facts.ts). */
export const STAGE_FACTS = ['booking_created', 'booking_completed', 'order_created', 'order_paid'] as const;
export type StageFact = (typeof STAGE_FACTS)[number];
export const FACT_LABELS: Record<StageFact, string> = {
  booking_created: 'Agenda una cita',
  booking_completed: 'Completa una cita',
  order_created: 'Hace un pedido',
  order_paid: 'Paga un pedido',
};

export const DEFAULT_LOST_REASONS = ['Precio', 'Eligió a la competencia', 'Sin respuesta', 'No era el momento', 'Otro'];
export const MAX_LOST_REASONS = 20;
export const REAL_ESTATE_PIPELINE_KEY = 'real_estate';

/** The workspace's lost reasons (settings.crm.lost_reasons), else the defaults. */
export function lostReasons(settings: unknown): string[] {
  const list = (settings as { crm?: { lost_reasons?: unknown } } | null)?.crm?.lost_reasons;
  return Array.isArray(list) && list.length
    ? list.filter((r): r is string => typeof r === 'string' && !!r.trim())
    : DEFAULT_LOST_REASONS;
}

/** "Otro" / "Other" needs a written detail when closing as lost. */
export const needsDetails = (reason: string | null | undefined) =>
  !!reason && /^(otro|otra|other)s?$/i.test(reason.trim());

/** Trim, drop blanks and case-insensitive duplicates, cap at 20. */
export function cleanReasons(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of list) {
    const v = r.trim().slice(0, 80);
    const k = v.toLowerCase();
    if (!v || seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out.slice(0, MAX_LOST_REASONS);
}

/** Stage probability of the weighted value: last stage 1, others 0.1 → 0.9. */
export function stageProbability(index: number, count: number): number {
  if (count <= 1 || index >= count - 1) return 1;
  if (count === 2) return 0.1;
  return 0.1 + (0.8 * index) / (count - 2);
}

export interface AnalyticsDeal {
  stage_id: string;
  status: 'open' | 'won' | 'lost';
  value: number | string | null;
  won_at?: string | null;
  lost_at?: string | null;
  updated_at?: string | null;
  created_at: string;
}

export interface PipelineStats {
  totalDeals: number;
  pipelineValue: number;
  avgDeal: number;
  weighted: number;
  wonMonth: number;
  lostMonth: number;
}

/** The web's six tiles, from all the pipeline's deals (ignores the status filter). */
export function pipelineStats(deals: AnalyticsDeal[], stageIds: string[], now: Date): PipelineStats {
  const num = (v: AnalyticsDeal['value']) => Number(v) || 0;
  const live = deals.filter((d) => d.status !== 'lost');
  const pipelineValue = live.reduce((n, d) => n + num(d.value), 0);
  const weighted = deals
    .filter((d) => d.status === 'open')
    .reduce((n, d) => {
      const i = stageIds.indexOf(d.stage_id);
      return n + num(d.value) * (i < 0 ? 0 : stageProbability(i, stageIds.length));
    }, 0);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const since = (d: AnalyticsDeal, at: string | null | undefined) =>
    new Date(at ?? d.updated_at ?? d.created_at).getTime() >= monthStart;
  return {
    totalDeals: live.length,
    pipelineValue,
    avgDeal: live.length ? pipelineValue / live.length : 0,
    weighted,
    wonMonth: deals.filter((d) => d.status === 'won' && since(d, d.won_at)).length,
    lostMonth: deals.filter((d) => d.status === 'lost' && since(d, d.lost_at)).length,
  };
}

export const STAT_INFO: Record<keyof PipelineStats, { label: string; tip: string }> = {
  totalDeals: {
    label: 'Negocios',
    tip: 'Todos los negocios de este embudo excepto los perdidos. Incluye los ganados.',
  },
  pipelineValue: {
    label: 'Valor del embudo',
    tip: 'Suma del valor de todos los negocios del embudo, sin contar los perdidos.',
  },
  avgDeal: { label: 'Ticket promedio', tip: 'Valor del embudo dividido entre el número de negocios no perdidos.' },
  weighted: {
    label: 'Valor ponderado',
    tip: 'Ingreso esperado: valor de cada negocio abierto × probabilidad de su etapa (primera ≈ 10 %, hasta 90 %; ganado = 100 %). Sin perdidos.',
  },
  wonMonth: { label: 'Ganados este mes', tip: 'Negocios marcados como ganados desde el primer día del mes.' },
  lostMonth: { label: 'Perdidos este mes', tip: 'Negocios marcados como perdidos desde el primer día del mes.' },
};
