import 'server-only'
import { tenantDb } from '@/lib/db/tenant'
import type { TemplateDraft } from '@/lib/templates/model'
import type { ReminderPlaceholder } from './reminder-settings'

// WhatsApp templates for the post-visit messages: the feedback request (~1 day
// after the visit) and the check-in (~1 week after). By then the customer's
// 24-hour window is usually closed, so plain text fails; these templates go
// instead. Whasalia creates them and sends them to Meta on its own (see
// ensureReminderTemplates); they show in Settings → Templates.

export type VisitKind = 'feedback' | 'followup'
type Lang = 'es' | 'en'

export const VISIT_TEMPLATE_NAMES: Record<VisitKind, string> = {
  feedback: 'opinion_cita_whasalia',
  followup: 'seguimiento_cita_whasalia',
}

const BODY: Record<VisitKind, Record<Lang, (v: { nombre: string; cita: string; negocio: string }) => string>> = {
  feedback: {
    es: (v) => `Hola ${v.nombre}, gracias por tu ${v.cita} en ${v.negocio}. ¿Cómo te fue? Respóndenos con un número del 1 al 5 (5 es excelente). Tu opinión nos ayuda a mejorar.`,
    en: (v) => `Hi ${v.nombre}, thank you for your ${v.cita} at ${v.negocio}. How did it go? Reply with a number from 1 to 5 (5 is excellent). Your feedback helps us improve.`,
  },
  followup: {
    es: (v) => `Hola ${v.nombre}, ha pasado una semana desde tu ${v.cita} en ${v.negocio}. ¿Cómo estás? Si quieres agendar de nuevo o tienes alguna pregunta, responde a este mensaje.`,
    en: (v) => `Hi ${v.nombre}, it's been a week since your ${v.cita} at ${v.negocio}. How are you? If you'd like to book again or have any questions, reply to this message.`,
  },
}

export function visitTemplateDraft(kind: VisitKind, lang: Lang): TemplateDraft {
  const es = lang === 'es'
  return {
    name: VISIT_TEMPLATE_NAMES[kind],
    category: 'Utility',
    language: lang,
    header: { type: 'none' },
    body: BODY[kind][lang]({ nombre: '{{nombre_cliente}}', cita: '{{cita}}', negocio: '{{nombre_negocio}}' }),
    footer: '',
    buttons: [],
    variables: [
      { key: 'nombre_cliente', label: es ? 'Nombre del cliente' : 'Customer name', example: 'Ana', source: 'contact.name' },
      { key: 'cita', label: es ? 'Cita' : 'Appointment', example: es ? 'cita de Corte clásico' : 'Haircut appointment', source: 'manual' },
      { key: 'nombre_negocio', label: es ? 'Negocio' : 'Business', example: es ? 'Barbería Demo' : 'Demo Barbershop', source: 'workspace.name' },
    ],
  }
}

/** Body parameters ({{1}}…{{3}}) for one booking, and the text the customer reads. */
export function visitTemplateComponents(kind: VisitKind, values: Record<ReminderPlaceholder, string>, lang: Lang) {
  const v = {
    nombre: values.nombre || (lang === 'es' ? 'cliente' : 'there'),
    cita: [values.cita, values.servicio].filter(Boolean).join(lang === 'es' ? ' de ' : ' — '),
    negocio: values.negocio,
  }
  return {
    components: [{ type: 'body', parameters: [v.nombre, v.cita, v.negocio].map((text) => ({ type: 'text', text })) }],
    text: BODY[kind][lang](v),
  }
}

export async function visitTemplate(workspaceId: string, kind: VisitKind, lang: Lang): Promise<{ status: string; language: string } | null> {
  const row = await tenantDb(workspaceId)
    .message_templates.findFirst({ where: { name: VISIT_TEMPLATE_NAMES[kind], language: lang }, select: { status: true, language: true } })
    .catch(() => null)
  return row ? { status: row.status ?? 'Draft', language: row.language ?? lang } : null
}
