/**
 * Starter flow templates.
 *
 * Three pre-canned flows users can clone with one click instead of
 * building from scratch. Each template is a plain JS object describing
 * the same shape `/api/flows` PUT accepts — name, trigger config,
 * entry_node_id, fallback_policy, nodes[] — keyed by a stable
 * `slug`.
 *
 * The clone path (`/api/flows` POST with `template_slug`) creates a
 * NEW flow_row + flow_nodes rows for the user. `node_key`s are kept
 * verbatim (they're stable strings, not UUIDs, so cloning never
 * needs to rewrite edge references).
 *
 * Choosing a single static module over a DB-backed gallery for v1
 * because: (a) the set is small and changes with code releases, not
 * data; (b) keeps templates portable across self-hosted instances
 * without migrations; (c) editing in source is the lowest-friction
 * way to add the next template.
 */

import type {
  CollectInputNodeConfig,
  ConditionNodeConfig,
  HandoffNodeConfig,
  KeywordTriggerConfig,
  SendButtonsNodeConfig,
  SendListNodeConfig,
  SendMessageNodeConfig,
  StartNodeConfig,
} from "./types";
import type { AppLocale } from "@/i18n/config";

export type FlowTemplateNodeType =
  | "start"
  | "send_message"
  | "send_buttons"
  | "send_list"
  | "collect_input"
  | "condition"
  | "set_tag"
  | "handoff"
  | "end";

export interface FlowTemplateNode {
  node_key: string;
  node_type: FlowTemplateNodeType;
  config:
    | StartNodeConfig
    | SendMessageNodeConfig
    | SendButtonsNodeConfig
    | SendListNodeConfig
    | CollectInputNodeConfig
    | ConditionNodeConfig
    | HandoffNodeConfig
    | Record<string, unknown>;
}

export interface FlowTemplate {
  slug: string;
  name: string;
  description: string;
  /** Used by the gallery to surface a relevant icon. lucide-react name. */
  icon: "MessageSquare" | "HelpCircle" | "UserPlus";
  trigger_type: "keyword" | "first_inbound_message" | "manual";
  trigger_config: KeywordTriggerConfig | Record<string, unknown>;
  entry_node_id: string;
  nodes: FlowTemplateNode[];
}

// Texts of each template in the language of the person who clones it
// (the flow and its messages are created in that language).
const TEXTS = {
  es: {
    welcome: {
      name: "Menú de bienvenida",
      description: "Saluda a quien escribe una palabra clave y lo pasa al agente correcto según sea cliente nuevo o existente.",
      keywords: ["soporte", "ayuda", "hola"],
      text: "¡Hola! 👋 Bienvenido a soporte. ¿Ya eres cliente o es tu primera vez?",
      footer: "Toca un botón para continuar.",
      existing: "Ya soy cliente",
      newer: "Soy nuevo",
      existingNote: "Cliente actual necesita ayuda: revisa su historial antes de responder.",
      newNote: "Cliente nuevo: comparte precios y el enlace para empezar.",
    },
    faq: {
      name: "Bot de preguntas frecuentes",
      description: "Responde preguntas comunes automáticamente. El cliente elige un tema de una lista; el bot le da la respuesta y termina.",
      keywords: ["preguntas", "consulta", "info"],
      text: "¿En qué te puedo ayudar?",
      button: "Ver temas",
      common: "Preguntas comunes",
      hours: "Horario de atención",
      pricing: "Precios",
      refunds: "Devoluciones",
      other: "Otros",
      human: "Hablar con una persona",
      hoursAnswer: "Atendemos de lunes a viernes, de 9 a. m. a 6 p. m. Los fines de semana solo vemos casos urgentes.",
      pricingAnswer: "Nuestros precios empiezan en S/ 30 al mes. Mira todos los detalles en https://example.com/precios.",
      refundsAnswer: "Aceptamos devoluciones hasta 30 días después de la compra. Respóndenos con tu número de pedido y lo revisamos.",
      humanNote: "El cliente pidió hablar con una persona desde las preguntas frecuentes.",
    },
    lead: {
      name: "Captura de prospectos",
      description: "Saluda a quien escribe por primera vez, pide nombre, email y empresa, y lo pasa a ventas con las respuestas en la nota.",
      intro: "¡Bienvenido! 👋 Te haré unas preguntas rápidas para comunicarte con la persona indicada.",
      askName: "¿Cómo te llamas?",
      askEmail: "¡Gracias, {{vars.name}}! ¿Cuál es tu correo?",
      askCompany: "Ya casi: ¿cómo se llama tu empresa?",
      note: "Cliente nuevo: nombre={{vars.name}}, correo={{vars.email}}, empresa={{vars.company}}.",
    },
  },
  en: {
    welcome: {
      name: "Welcome menu",
      description: "Greet customers who type a keyword and route them to the right agent based on whether they're new or existing.",
      keywords: ["support", "help", "hi"],
      text: "Hi! 👋 Welcome to support. Are you an existing customer or new here?",
      footer: "Tap a button below to continue.",
      existing: "Existing customer",
      newer: "New customer",
      existingNote: "Existing customer needs assistance — please check account history before replying.",
      newNote: "New customer — share pricing + onboarding link.",
    },
    faq: {
      name: "FAQ bot",
      description: "Answer common questions automatically. Customer picks a topic from a list; the bot replies with the answer and ends.",
      keywords: ["faq", "question", "info"],
      text: "What can I help you with?",
      button: "View topics",
      common: "Common questions",
      hours: "Opening hours",
      pricing: "Pricing",
      refunds: "Refund policy",
      other: "Other",
      human: "Talk to a human",
      hoursAnswer: "We're open Mon–Fri, 9am–6pm local time. Weekend support is limited to urgent issues.",
      pricingAnswer: "Our pricing starts at $9/mo. Visit https://example.com/pricing for the full breakdown.",
      refundsAnswer: "Refunds are honored within 30 days of purchase. Reply with your order number and we'll process it.",
      humanNote: "Customer asked to talk to a human from the FAQ bot.",
    },
    lead: {
      name: "Lead capture",
      description: "Greet first-time inbounds, capture name + email + company, then hand off to sales with the answers in the note.",
      intro: "Welcome! 👋 I'll ask a few quick questions so we can get you to the right person.",
      askName: "What's your name?",
      askEmail: "Thanks {{vars.name}}! What's your work email?",
      askCompany: "Almost done — what's your company name?",
      note: "New lead — name={{vars.name}}, email={{vars.email}}, company={{vars.company}}.",
    },
  },
} satisfies Record<AppLocale, unknown>;

type Texts = (typeof TEXTS)["es"];

// 1. Welcome menu: buttons, then a handoff to the right agent.
const welcomeMenu = (x: Texts["welcome"]): FlowTemplate => ({
  slug: "welcome_menu",
  name: x.name,
  description: x.description,
  icon: "MessageSquare",
  trigger_type: "keyword",
  trigger_config: { keywords: x.keywords, match_type: "contains" },
  entry_node_id: "start",
  nodes: [
    { node_key: "start", node_type: "start", config: { next_node_key: "welcome" } },
    {
      node_key: "welcome",
      node_type: "send_buttons",
      config: {
        text: x.text,
        footer_text: x.footer,
        buttons: [
          { reply_id: "existing", title: x.existing, next_node_key: "existing_handoff" },
          { reply_id: "new", title: x.newer, next_node_key: "new_handoff" },
        ],
      } as SendButtonsNodeConfig,
    },
    { node_key: "existing_handoff", node_type: "handoff", config: { note: x.existingNote } as HandoffNodeConfig },
    { node_key: "new_handoff", node_type: "handoff", config: { note: x.newNote } as HandoffNodeConfig },
  ],
});

// 2. FAQ bot: list-message answers, fully automated.
const faqBot = (x: Texts["faq"]): FlowTemplate => ({
  slug: "faq_bot",
  name: x.name,
  description: x.description,
  icon: "HelpCircle",
  trigger_type: "keyword",
  trigger_config: { keywords: x.keywords, match_type: "contains" },
  entry_node_id: "start",
  nodes: [
    { node_key: "start", node_type: "start", config: { next_node_key: "topics" } },
    {
      node_key: "topics",
      node_type: "send_list",
      config: {
        text: x.text,
        button_label: x.button,
        sections: [
          {
            title: x.common,
            rows: [
              { reply_id: "hours", title: x.hours, next_node_key: "answer_hours" },
              { reply_id: "pricing", title: x.pricing, next_node_key: "answer_pricing" },
              { reply_id: "refunds", title: x.refunds, next_node_key: "answer_refunds" },
            ],
          },
          { title: x.other, rows: [{ reply_id: "human", title: x.human, next_node_key: "human_handoff" }] },
        ],
      } as SendListNodeConfig,
    },
    { node_key: "answer_hours", node_type: "send_message", config: { text: x.hoursAnswer, next_node_key: "end" } as SendMessageNodeConfig },
    { node_key: "answer_pricing", node_type: "send_message", config: { text: x.pricingAnswer, next_node_key: "end" } as SendMessageNodeConfig },
    { node_key: "answer_refunds", node_type: "send_message", config: { text: x.refundsAnswer, next_node_key: "end" } as SendMessageNodeConfig },
    { node_key: "human_handoff", node_type: "handoff", config: { note: x.humanNote } as HandoffNodeConfig },
    { node_key: "end", node_type: "end", config: {} },
  ],
});

// 3. Lead capture: collect_input chain, ends in a handoff.
const leadCapture = (x: Texts["lead"]): FlowTemplate => ({
  slug: "lead_capture",
  name: x.name,
  description: x.description,
  icon: "UserPlus",
  trigger_type: "first_inbound_message",
  trigger_config: {},
  entry_node_id: "start",
  nodes: [
    { node_key: "start", node_type: "start", config: { next_node_key: "intro" } },
    { node_key: "intro", node_type: "send_message", config: { text: x.intro, next_node_key: "ask_name" } as SendMessageNodeConfig },
    { node_key: "ask_name", node_type: "collect_input", config: { prompt_text: x.askName, var_key: "name", next_node_key: "ask_email" } as CollectInputNodeConfig },
    { node_key: "ask_email", node_type: "collect_input", config: { prompt_text: x.askEmail, var_key: "email", next_node_key: "ask_company" } as CollectInputNodeConfig },
    { node_key: "ask_company", node_type: "collect_input", config: { prompt_text: x.askCompany, var_key: "company", next_node_key: "handoff" } as CollectInputNodeConfig },
    { node_key: "handoff", node_type: "handoff", config: { note: x.note } as HandoffNodeConfig },
  ],
});

// ============================================================
// Registry
// ============================================================

function templatesFor(locale: AppLocale): FlowTemplate[] {
  const x = TEXTS[locale] ?? TEXTS.es;
  return [welcomeMenu(x.welcome), faqBot(x.faq), leadCapture(x.lead)];
}

export function getFlowTemplate(slug: string, locale: AppLocale = "es"): FlowTemplate | null {
  return templatesFor(locale).find((t) => t.slug === slug) ?? null;
}

export function listFlowTemplates(locale: AppLocale = "es"): FlowTemplate[] {
  return templatesFor(locale);
}
