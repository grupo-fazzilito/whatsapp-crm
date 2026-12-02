// AI agents: field options, Spanish labels and the "Nuevo agente" templates,
// mirrored from the web (../src/components/agents/types.ts,
// ../src/lib/agents/templates.ts, ../src/i18n/messages/es/agents.json). Pure.

export const AGENT_TONES = ['friendly', 'professional', 'formal', 'playful', 'empathetic', 'concise'] as const;
export type AgentTone = (typeof AGENT_TONES)[number];

export const AGENT_SKILLS = ['router', 'faq', 'bookings', 'catalog', 'orders', 'handover'] as const;
export type AgentSkill = (typeof AGENT_SKILLS)[number];

export type AgentLanguage = 'auto' | 'es' | 'en';
export type HandoverMode = 'auto' | 'member' | 'team';

export const TONE_LABELS: Record<AgentTone, string> = {
  friendly: 'Amigable',
  professional: 'Profesional',
  formal: 'Formal',
  playful: 'Divertido',
  empathetic: 'Empático',
  concise: 'Conciso',
};

export const SKILL_LABELS: Record<AgentSkill, string> = {
  router: 'Recepcionista',
  faq: 'Preguntas frecuentes',
  bookings: 'Citas y reservas',
  catalog: 'Catálogo',
  orders: 'Pedidos',
  handover: 'Pasar a una persona',
};

export const LANGUAGE_LABELS: Record<AgentLanguage, string> = {
  auto: 'Automático (el del cliente)',
  es: 'Español',
  en: 'Inglés',
};

/** Model override per agent; '' = automatic provider order. */
export const AGENT_MODELS = [
  { value: '', label: 'Automático (recomendado)' },
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'deepseek-flash', label: 'DeepSeek Flash' },
  { value: 'gpt-4o-mini', label: 'GPT-4o mini' },
];

export const MAX_TRAINING_CONTEXT = 5000;

/** Full row of GET /api/agents/[id]. */
export interface AgentFull {
  id: string;
  name: string;
  description: string | null;
  avatar_url: string | null;
  persona: string | null;
  tone: string;
  instructions: string | null;
  language: AgentLanguage;
  skills: string[];
  greeting_message: string | null;
  after_hours_message: string | null;
  escalation_keywords: string[];
  business_hours_only: boolean;
  crm_actions: boolean | null;
  model: string | null;
  enabled: boolean;
  transfer_agent_ids: string[] | null;
  training_context: string | null;
  handover_mode: HandoverMode | null;
  handover_user_id: string | null;
  handover_team_id: string | null;
  updated_at?: string;
}

export type AgentDraft = Omit<AgentFull, 'id' | 'avatar_url' | 'training_context' | 'updated_at'> & {
  crm_actions: boolean;
  transfer_agent_ids: string[];
  handover_mode: HandoverMode;
};

export function toDraft(a: AgentFull): AgentDraft {
  return {
    name: a.name,
    description: a.description ?? '',
    persona: a.persona ?? '',
    tone: a.tone,
    instructions: a.instructions ?? '',
    language: a.language ?? 'auto',
    skills: [...(a.skills ?? [])],
    greeting_message: a.greeting_message ?? '',
    after_hours_message: a.after_hours_message ?? '',
    escalation_keywords: [...(a.escalation_keywords ?? [])],
    business_hours_only: !!a.business_hours_only,
    crm_actions: a.crm_actions ?? true,
    model: a.model ?? null,
    enabled: a.enabled,
    transfer_agent_ids: [...(a.transfer_agent_ids ?? [])],
    handover_mode: a.handover_mode ?? 'auto',
    handover_user_id: a.handover_user_id ?? null,
    handover_team_id: a.handover_team_id ?? null,
  };
}

const nullIfEmpty = (s: string | null) => (s && s.trim() ? s.trim() : null);

/** PATCH body, same normalisation as the web editor. */
export function draftToBody(d: AgentDraft, otherAgentIds: string[]): Record<string, unknown> {
  return {
    name: d.name.trim(),
    description: nullIfEmpty(d.description),
    persona: nullIfEmpty(d.persona),
    tone: d.tone,
    instructions: nullIfEmpty(d.instructions),
    language: d.language,
    skills: d.skills,
    greeting_message: nullIfEmpty(d.greeting_message),
    after_hours_message: nullIfEmpty(d.after_hours_message),
    escalation_keywords: d.escalation_keywords,
    business_hours_only: d.business_hours_only,
    crm_actions: d.crm_actions,
    enabled: d.enabled,
    model: d.model || null,
    transfer_agent_ids: d.transfer_agent_ids.filter((id) => otherAgentIds.includes(id)),
    handover_mode: d.handover_mode,
    handover_user_id: d.handover_mode === 'member' ? d.handover_user_id : null,
    handover_team_id: d.handover_mode === 'team' ? d.handover_team_id : null,
  };
}

/** "a, b , c" → ['a','b','c'] without blanks or repeats. */
export function parseKeywords(text: string): string[] {
  const out: string[] = [];
  for (const k of text.split(',').map((x) => x.trim())) if (k && !out.includes(k)) out.push(k);
  return out;
}

// ---- Templates ("Nuevo agente") -------------------------------------------------

type ModuleFlags = Partial<Record<'bookings' | 'products' | 'orders', boolean>>;

export interface AgentTemplate {
  key: 'receptionist' | 'sales' | 'real_estate' | 'support' | 'router' | 'blank';
  skills: AgentSkill[];
  tone: AgentTone;
  requires?: 'bookings' | 'products' | 'orders';
  industry?: string;
  name: string;
  description: string;
  persona: string;
  greeting: string;
}

export const AGENT_TEMPLATES: AgentTemplate[] = [
  {
    key: 'receptionist',
    skills: ['faq', 'bookings', 'handover'],
    tone: 'friendly',
    requires: 'bookings',
    name: 'Recepcionista',
    description: 'Agenda citas, responde horarios, precios y ubicación.',
    persona: 'Amable, ordenada y resolutiva. Confirma siempre fecha, hora y nombre antes de reservar.',
    greeting: '¡Hola! 👋 Soy la recepcionista de {business}. ¿Quieres reservar una cita o tienes alguna consulta?',
  },
  {
    key: 'sales',
    skills: ['faq', 'catalog', 'orders', 'handover'],
    tone: 'friendly',
    requires: 'products',
    name: 'Vendedor',
    description: 'Muestra el catálogo, recomienda productos y toma pedidos.',
    persona: 'Entusiasta y servicial. Recomienda según lo que el cliente busca y guía hasta cerrar el pedido.',
    greeting: '¡Hola! 😊 Bienvenido a {business}. ¿Qué estás buscando hoy?',
  },
  {
    key: 'real_estate',
    skills: ['faq', 'catalog', 'bookings', 'handover'],
    tone: 'professional',
    industry: 'real_estate',
    name: 'Asesor inmobiliario',
    description: 'Califica al interesado, muestra propiedades y agenda visitas.',
    persona: 'Profesional y cercano. Pregunta operación, zona, presupuesto y dormitorios antes de recomendar.',
    greeting: '¡Hola! 🏡 Soy el asesor de {business}. ¿Buscas comprar o alquilar?',
  },
  {
    key: 'support',
    skills: ['faq', 'handover'],
    tone: 'empathetic',
    name: 'Soporte',
    description: 'Resuelve dudas y problemas; pasa a una persona cuando hace falta.',
    persona: 'Paciente y empático. Pide los datos necesarios y explica los pasos con claridad.',
    greeting: '¡Hola! Estoy aquí para ayudarte. Cuéntame qué pasó.',
  },
  {
    key: 'router',
    skills: ['router', 'handover'],
    tone: 'friendly',
    name: 'Recepción (enrutador)',
    description: 'Saluda, entiende qué necesita el cliente y lo pasa al agente indicado.',
    persona: 'Breve y cordial. No resuelve consultas largas: deriva al agente que corresponde.',
    greeting: '¡Hola! Bienvenido a {business}. ¿En qué te podemos ayudar?',
  },
  {
    key: 'blank',
    skills: ['faq', 'handover'],
    tone: 'friendly',
    name: 'Nuevo agente',
    description: '',
    persona: '',
    greeting: '',
  },
];

/** Training examples shown as placeholder (by template name is not stored, so a generic one). */
export const TRAINING_PLACEHOLDER =
  'Ejemplo: Envíos a todo Lima en 24 horas (S/ 10). Pagos por Yape, Plin o transferencia. Cambios dentro de 7 días con boleta.';

/** Templates that make sense for this business (industry + enabled modules). */
export function templatesFor(industry: string | null | undefined, modules: ModuleFlags): AgentTemplate[] {
  return AGENT_TEMPLATES.filter(
    (t) => (!t.industry || t.industry === industry) && (!t.requires || modules[t.requires]),
  );
}

/** Skills whose module is off are not offered. */
export function skillAvailable(s: AgentSkill, modules: ModuleFlags): boolean {
  return (
    (s !== 'bookings' || !!modules.bookings) &&
    (s !== 'catalog' || !!modules.products) &&
    (s !== 'orders' || !!modules.orders)
  );
}

/** Body for POST /api/agents from a template. */
export function agentFromTemplate(t: AgentTemplate, modules: ModuleFlags): Record<string, unknown> {
  return {
    name: t.name,
    description: t.description || null,
    persona: t.persona || null,
    tone: t.tone,
    skills: t.skills.filter((s) => skillAvailable(s, modules)),
    greeting_message: t.greeting || null,
    training_context: null,
    language: 'auto',
    enabled: true,
  };
}
