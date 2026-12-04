import 'server-only'
import { tenantDb } from '@/lib/db/tenant'
import { sendMessage } from '@/lib/messaging/send'
import { conversationForContact } from '@/lib/messaging/conversations'
import { windowState } from '@/lib/automations/followup-rules'
import type { ChannelType } from '@/lib/channels'
import { reminderValues } from './reminder-send'
import { VISIT_TEMPLATE_NAMES, visitTemplate, visitTemplateComponents, type VisitKind } from './visit-template'
import type { BookingBundle } from './server'

// One post-visit message (feedback request or check-in): plain text while the
// customer's reply window is open, the business's approved WhatsApp template
// otherwise. Other channels can't write after the window, so it's skipped.

type Ws = NonNullable<BookingBundle['workspace']>

export type VisitResult = { ok: true; messageId: string } | { ok: false; error: 'no_contact' | 'no_channel' | 'window_closed' | 'template_missing' | 'template_pending' | 'template_rejected' | string }

export async function sendVisitMessage(kind: VisitKind, b: BookingBundle, ws: Ws, text: string, metadata: Record<string, unknown>): Promise<VisitResult> {
  if (!b.contact_id) return { ok: false, error: 'no_contact' }
  const conversationId = await conversationForContact(ws.id, b.contact_id)
  if (!conversationId) return { ok: false, error: 'no_channel' }
  const conv = await tenantDb(ws.id)
    .conversations.findFirst({ where: { id: conversationId }, select: { last_customer_message_at: true, channels: { select: { type: true } } } })
    .catch(() => null)
  const channelType = (conv?.channels?.type ?? 'whatsapp') as ChannelType
  const lang = ws.locale === 'en' ? 'en' : 'es'

  if (windowState(channelType, (conv?.last_customer_message_at as string | null) ?? null).open) {
    const sent = await sendMessage({ workspaceId: ws.id, conversationId, content: { type: 'text', text }, sender: { type: 'bot' }, metadata })
    return sent.status === 'failed' ? { ok: false, error: sent.error ?? 'send failed' } : { ok: true, messageId: sent.externalId ?? sent.messageId }
  }
  if (channelType !== 'whatsapp') return { ok: false, error: 'window_closed' }
  const tpl = await visitTemplate(ws.id, kind, lang)
  if (!tpl) return { ok: false, error: 'template_missing' }
  if (tpl.status === 'Rejected') return { ok: false, error: 'template_rejected' }
  if (tpl.status !== 'Approved') return { ok: false, error: 'template_pending' }
  const name = VISIT_TEMPLATE_NAMES[kind]
  const { components, text: read } = visitTemplateComponents(kind, reminderValues(b, ws), lang)
  const sent = await sendMessage({
    workspaceId: ws.id,
    conversationId,
    content: { type: 'template', templateName: name, language: tpl.language, category: 'UTILITY', components },
    sender: { type: 'bot' },
    metadata: { ...metadata, template: name },
  })
  if (sent.status === 'failed') return { ok: false, error: sent.error ?? 'send failed' }
  // The inbox shows what the customer read, not "[Template: …]".
  if (sent.messageId) await tenantDb(ws.id).messages.updateMany({ where: { id: sent.messageId }, data: { content_text: read } }).catch(() => undefined)
  return { ok: true, messageId: sent.externalId ?? sent.messageId }
}
