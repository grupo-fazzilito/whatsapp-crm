// Public documentation of the MCP connector (shown in /api-docs#mcp).
// Pure — safe on the client. mcp.int.test.ts checks that this list matches
// the tools the server registers.

type L = { es: string; en: string }

export interface McpToolDoc {
  name: string
  /** Lowest role that gets the tool (as in the panel). */
  role: 'agent' | 'admin'
  /** Module that must be on, when it depends on one. */
  module?: 'bookings' | 'orders' | 'products'
  /** Sends a message to a customer (costs 1 credit). */
  sends?: boolean
  desc: L
}

export interface McpToolGroup {
  id: string
  title: L
  tools: McpToolDoc[]
}

export const MCP_PATH_DOC = '/api/mcp'

export const MCP_TOOL_GROUPS: McpToolGroup[] = [
  {
    id: 'read',
    title: { es: 'Leer', en: 'Read' },
    tools: [
      { name: 'get_business', role: 'agent', desc: { es: 'El negocio conectado, tu rol, los módulos activos y (administradores) los créditos.', en: 'The connected business, your role, the active modules and (admins) the credits.' } },
      { name: 'list_conversations', role: 'agent', desc: { es: 'Conversaciones de la bandeja; filtra por estado, canal, asignado o contacto.', en: 'Inbox conversations; filter by status, channel, assignee or contact.' } },
      { name: 'get_conversation', role: 'agent', desc: { es: 'Una conversación con su canal, contacto y estado.', en: 'One conversation with its channel, contact and status.' } },
      { name: 'list_messages', role: 'agent', desc: { es: 'Mensajes de una conversación (sin notas internas).', en: 'Messages of a conversation (no internal notes).' } },
      { name: 'list_contacts', role: 'agent', desc: { es: 'Busca contactos por texto, teléfono o correo.', en: 'Search contacts by text, phone or email.' } },
      { name: 'get_contact', role: 'agent', desc: { es: 'Un contacto con sus etiquetas.', en: 'One contact with its tags.' } },
      { name: 'list_tags', role: 'agent', desc: { es: 'Etiquetas del negocio.', en: "The business's tags." } },
      { name: 'list_members', role: 'agent', desc: { es: 'Personas del equipo (para asignar conversaciones).', en: 'Team members (to assign conversations).' } },
      { name: 'list_agents', role: 'agent', desc: { es: 'Agentes de IA, su configuración y los canales que atienden.', en: 'AI agents, their setup and the channels they answer.' } },
      { name: 'list_faqs', role: 'agent', desc: { es: 'Preguntas frecuentes que usan los agentes.', en: 'FAQs the agents use.' } },
      { name: 'list_automations', role: 'agent', desc: { es: 'Automatizaciones y si están activas.', en: 'Automations and whether they are on.' } },
      { name: 'get_automation', role: 'agent', desc: { es: 'Una automatización con sus pasos.', en: 'One automation with its steps.' } },
      { name: 'list_flows', role: 'agent', desc: { es: 'Flujos de conversación y su estado.', en: 'Conversation flows and their status.' } },
      { name: 'get_flow', role: 'agent', desc: { es: 'Un flujo con todos sus nodos.', en: 'One flow with all its nodes.' } },
      { name: 'list_quick_replies', role: 'agent', desc: { es: 'Respuestas rápidas del equipo.', en: "The team's quick replies." } },
      { name: 'list_comment_rules', role: 'agent', desc: { es: 'Respuestas automáticas a comentarios.', en: 'Automatic comment replies.' } },
      { name: 'list_whatsapp_templates', role: 'agent', desc: { es: 'Plantillas de WhatsApp con su estado y la regla de IA de cada botón.', en: 'WhatsApp templates with their status and the AI rule of each button.' } },
      { name: 'list_bookings', role: 'agent', module: 'bookings', desc: { es: 'Citas y reservas.', en: 'Appointments and bookings.' } },
      { name: 'list_orders', role: 'agent', module: 'orders', desc: { es: 'Pedidos de la tienda.', en: 'Store orders.' } },
      { name: 'list_products', role: 'agent', module: 'products', desc: { es: 'Productos del catálogo.', en: 'Catalog products.' } },
      { name: 'list_pipelines', role: 'agent', desc: { es: 'Embudos de venta y sus etapas.', en: 'Sales pipelines and their stages.' } },
      { name: 'list_deals', role: 'agent', desc: { es: 'Oportunidades de venta.', en: 'Sales deals.' } },
      { name: 'list_tasks', role: 'agent', desc: { es: 'Tareas del equipo.', en: 'Team tasks.' } },
      { name: 'get_report', role: 'agent', desc: { es: 'Métricas de un periodo (un agente ve su propio reporte, como en el panel).', en: 'Metrics for a period (an agent sees their own report, as in the panel).' } },
      { name: 'how_to_build', role: 'agent', desc: { es: 'Guía de disparadores, pasos y nodos para que la IA arme automatizaciones y flujos.', en: 'Guide to triggers, steps and nodes so the AI can build automations and flows.' } },
    ],
  },
  {
    id: 'inbox',
    title: { es: 'Bandeja y contactos', en: 'Inbox and contacts' },
    tools: [
      { name: 'reply_to_conversation', role: 'agent', sends: true, desc: { es: 'Envía texto, archivo o plantilla al cliente. 1 crédito por mensaje; texto libre solo dentro de las 24 h de WhatsApp.', en: 'Sends text, a file or a template to the customer. 1 credit per message; free text only within WhatsApp’s 24 h.' } },
      { name: 'update_conversation', role: 'agent', desc: { es: 'Estado, prioridad, asignado, equipo o agente de IA; pausar o reanudar la IA.', en: 'Status, priority, assignee, team or AI agent; pause or resume the AI.' } },
      { name: 'create_contact', role: 'agent', desc: { es: 'Crea un contacto.', en: 'Creates a contact.' } },
      { name: 'update_contact', role: 'agent', desc: { es: 'Cambia nombre, teléfono, correo o empresa.', en: 'Changes name, phone, email or company.' } },
      { name: 'tag_contact', role: 'agent', desc: { es: 'Agrega una etiqueta (la crea si no existe, con el permiso «Etiquetas»).', en: 'Adds a tag (creates it if missing, with the «Tags» permission).' } },
      { name: 'untag_contact', role: 'agent', desc: { es: 'Quita una etiqueta.', en: 'Removes a tag.' } },
      { name: 'create_tag', role: 'agent', desc: { es: 'Crea una etiqueta, sin necesidad de un contacto.', en: 'Creates a tag, no contact needed.' } },
      { name: 'update_tag', role: 'agent', desc: { es: 'Cambia el nombre, color o pista para la IA de una etiqueta.', en: "Changes a tag's name, color or AI hint." } },
      { name: 'create_team', role: 'admin', desc: { es: 'Crea un equipo (Ventas, Soporte...) con o sin miembros.', en: 'Creates a team (Sales, Support...) with or without members.' } },
      { name: 'merge_contacts', role: 'agent', desc: { es: 'Une dos contactos del mismo cliente (todo pasa al que se queda; el otro se elimina).', en: 'Merges two contacts of the same customer (everything moves to the one that stays; the other is deleted).' } },
      { name: 'create_quick_reply', role: 'agent', desc: { es: 'Crea una respuesta rápida (compartida solo si eres administrador).', en: 'Creates a quick reply (shared only if you are an admin).' } },
    ],
  },
  {
    id: 'config',
    title: { es: 'Agentes de IA y reglas', en: 'AI agents and rules' },
    tools: [
      { name: 'create_agent', role: 'admin', desc: { es: 'Crea un agente de IA.', en: 'Creates an AI agent.' } },
      { name: 'update_agent', role: 'admin', desc: { es: 'Cambia reglas, tono, mensajes o conocimiento de un agente (se puede deshacer).', en: "Changes an agent's rules, tone, messages or knowledge (can be undone)." } },
      { name: 'create_faq', role: 'admin', desc: { es: 'Crea una pregunta frecuente.', en: 'Creates a FAQ.' } },
      { name: 'update_faq', role: 'admin', desc: { es: 'Cambia una pregunta frecuente.', en: 'Changes a FAQ.' } },
      { name: 'set_template_button_rules', role: 'admin', desc: { es: 'Qué hace la IA cuando presionan cada botón de una plantilla.', en: 'What the AI does when each template button is pressed.' } },
      { name: 'create_comment_rule', role: 'admin', desc: { es: 'Respuesta automática a comentarios de Instagram o Facebook.', en: 'Automatic reply to Instagram or Facebook comments.' } },
      { name: 'create_automation', role: 'admin', desc: { es: 'Crea una automatización (disparador + pasos), activa o no.', en: 'Creates an automation (trigger + steps), on or off.' } },
      { name: 'set_automation_active', role: 'admin', desc: { es: 'Activa o pausa una automatización.', en: 'Turns an automation on or off.' } },
      { name: 'create_flow', role: 'admin', desc: { es: 'Crea un flujo con sus nodos y, si quieres, lo publica.', en: 'Creates a flow with its nodes and, if you want, publishes it.' } },
      { name: 'set_flow_status', role: 'admin', desc: { es: 'Publica, pasa a borrador o archiva un flujo.', en: 'Publishes, drafts or archives a flow.' } },
    ],
  },
  {
    id: 'crm',
    title: { es: 'CRM', en: 'CRM' },
    tools: [
      { name: 'create_task', role: 'agent', desc: { es: 'Crea una tarea.', en: 'Creates a task.' } },
      { name: 'create_product', role: 'admin', module: 'products', desc: { es: 'Crea un producto del catálogo (nombre, precio, stock). Las fotos se suben desde el panel.', en: 'Creates a catalog product (name, price, stock). Photos are uploaded from the panel.' } },
      { name: 'create_pipeline', role: 'admin', desc: { es: 'Crea un embudo de ventas con sus etapas.', en: 'Creates a sales pipeline with its stages.' } },
      { name: 'create_deal', role: 'agent', desc: { es: 'Crea una oportunidad en un embudo.', en: 'Creates a deal in a pipeline.' } },
      { name: 'update_deal', role: 'agent', desc: { es: 'Mueve de etapa, cambia el valor o marca ganada o perdida.', en: 'Moves stage, changes value or marks won or lost.' } },
    ],
  },
]

export const MCP_CLIENT_CONFIG = (url: string) => `{
  "mcpServers": {
    "whasalia": { "url": "${url}" }
  }
}`

export const MCP_API_KEY_CONFIG = (url: string) => `{
  "mcpServers": {
    "whasalia": {
      "url": "${url}",
      "headers": { "Authorization": "Bearer wsl_live_…" }
    }
  }
}`
