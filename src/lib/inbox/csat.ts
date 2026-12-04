import 'server-only'
import { tenantDb } from '@/lib/db/tenant'
import { sendMessage } from '@/lib/messaging/send'
import type { OutboundContent } from '@/lib/channels/types'
import { recordEvent } from './server'
import {
  CSAT_ANSWER_MS,
  CSAT_COMMENT_MS,
  CUSTOMER_WINDOW_MS,
  csatSettingsOf,
  csatTexts,
  defaultCsatQuestion,
  parseRating,
  ratingReplyId,
  skipsSurvey,
} from './csat-rules'

// Satisfaction survey (CSAT). When a person resolves a conversation and the
// business turned the survey on, the customer gets "rate us from 1 to 5" on
// the same channel, as a bot message (free: no credits). The rating is kept
// without reopening the chat; a low rating asks for an optional comment.
// Rules and texts: ./csat-rules.ts.

const META = { source: 'csat' } as const

export type CsatSendResult = 'sent' | 'off' | 'skipped_reason' | 'no_human' | 'window' | 'pending' | 'failed' | 'not_found'

export interface CsatResolve {
  workspaceId: string
  conversationId: string
  /** Who resolved it. */
  resolvedBy: string | null
  reason: string | null
  locale: string | null | undefined
  now?: Date
}

/** Sends the survey for a conversation a person just resolved, when it applies. */
export async function maybeSendCsat(input: CsatResolve): Promise<CsatSendResult> {
  const { workspaceId, conversationId } = input
  const now = input.now ?? new Date()
  const db = tenantDb(workspaceId)
  const ws = await db.workspaces.findFirst({ where: { id: workspaceId }, select: { settings: true } })
  const settings = csatSettingsOf(ws?.settings)
  if (!settings.enabled) return 'off'
  if (skipsSurvey(input.reason)) return 'skipped_reason'

  const conv = await db.conversations.findFirst({
    where: { id: conversationId },
    select: { id: true, contact_id: true, channel_id: true, channel_type: true, assigned_agent_id: true, last_customer_message_at: true, created_at: true },
  })
  if (!conv) return 'not_found'
  // Outside the customer's 24-hour window only paid templates may be sent.
  const lastIn = conv.last_customer_message_at ? new Date(conv.last_customer_message_at).getTime() : 0
  if (!lastIn || now.getTime() - lastIn > CUSTOMER_WINDOW_MS) return 'window'

  // A person must have attended this round of the conversation (since it last reopened).
  const reopened = await db.conversation_events.findFirst({
    where: { conversation_id: conversationId, type: 'reopened' },
    orderBy: { created_at: 'desc' },
    select: { created_at: true },
  })
  const since = reopened?.created_at ?? conv.created_at ?? new Date(0)
  const human = await db.messages.findFirst({
    where: { conversation_id: conversationId, sender_type: 'agent', created_at: { gte: since } },
    select: { id: true },
  })
  if (!human) return 'no_human'

  const open = await db.csat_surveys.findFirst({
    where: { conversation_id: conversationId, status: 'sent', expires_at: { gt: now } },
    select: { id: true },
  })
  if (open) return 'pending'

  const survey = await db.csat_surveys.create({
    data: {
      workspace_id: workspaceId,
      conversation_id: conversationId,
      contact_id: conv.contact_id,
      channel_id: conv.channel_id,
      channel_type: conv.channel_type,
      agent_id: conv.assigned_agent_id ?? input.resolvedBy,
      sent_at: now,
      expires_at: new Date(now.getTime() + CSAT_ANSWER_MS),
    },
    select: { id: true },
  })

  const t = csatTexts(input.locale)
  const content: OutboundContent = {
    type: 'list',
    text: settings.question || defaultCsatQuestion(input.locale),
    buttonLabel: t.button,
    sections: [{ options: t.labels.map((label, i) => ({ id: ratingReplyId(survey.id, i + 1), title: `${i + 1} · ${label}` })) }],
  }
  const sent = await sendMessage({ workspaceId, conversationId, content, sender: { type: 'bot' }, metadata: { ...META, csat_survey_id: survey.id } }).catch(
    () => null,
  )
  if (!sent || sent.status === 'failed') {
    await db.csat_surveys.deleteMany({ where: { id: survey.id } }).catch(() => {})
    return 'failed'
  }
  return 'sent'
}

export interface CsatInbound {
  workspaceId: string
  conversationId: string
  /** Status of the conversation when the message arrived. */
  status: string | null
  text: string | null
  replyId: string | null
  now?: Date
}

/**
 * A customer message on a resolved conversation with a survey waiting:
 * the rating, or the comment after a low rating. Returns true when it was
 * taken as such (the conversation stays resolved). Any other message lets
 * the survey go and is handled as usual.
 */
export async function handleCsatReply(input: CsatInbound): Promise<boolean> {
  if (input.status !== 'closed') return false
  const now = input.now ?? new Date()
  const db = tenantDb(input.workspaceId)
  const survey = await db.csat_surveys.findFirst({
    where: {
      conversation_id: input.conversationId,
      OR: [
        { status: 'sent', expires_at: { gt: now } },
        { status: 'answered', comment_until: { gt: now } },
      ],
    },
    orderBy: { sent_at: 'desc' },
    select: { id: true, status: true, rating: true },
  })
  if (!survey) return false
  const ws = await db.workspaces.findFirst({ where: { id: input.workspaceId }, select: { locale: true } }).catch(() => null)
  const t = csatTexts(ws?.locale)

  if (survey.status === 'sent') {
    const rating = parseRating(input.text, input.replyId)
    if (rating === null) {
      // Not an answer: a new topic. The survey is dropped.
      await db.csat_surveys.updateMany({ where: { id: survey.id }, data: { expires_at: now } })
      return false
    }
    const askComment = rating <= 3
    const done = await db.csat_surveys.updateMany({
      where: { id: survey.id, status: 'sent' },
      data: { status: 'answered', rating, answered_at: now, comment_until: askComment ? new Date(now.getTime() + CSAT_COMMENT_MS) : null },
    })
    if (!done.count) return true
    await recordEvent({ workspaceId: input.workspaceId, conversationId: input.conversationId, type: 'csat', data: { rating, survey_id: survey.id } })
    await reply(input, askComment ? t.askComment : t.thanks)
    return true
  }

  // Waiting for the optional comment: only text counts.
  const comment = (input.text ?? '').trim()
  if (!comment || input.replyId) {
    await db.csat_surveys.updateMany({ where: { id: survey.id }, data: { comment_until: null } })
    return false
  }
  await db.csat_surveys.updateMany({ where: { id: survey.id }, data: { status: 'commented', comment: comment.slice(0, 2000), comment_until: null } })
  await db.conversation_events
    .updateMany({
      where: { conversation_id: input.conversationId, type: 'csat', data: { path: ['survey_id'], equals: survey.id } },
      data: { note: comment.slice(0, 500) },
    })
    .catch(() => {})
  await reply(input, t.thanksComment)
  return true
}

async function reply(input: CsatInbound, text: string) {
  await sendMessage({
    workspaceId: input.workspaceId,
    conversationId: input.conversationId,
    content: { type: 'text', text },
    sender: { type: 'bot' },
    metadata: { ...META },
  }).catch((err) => console.error('[csat] thanks failed:', err instanceof Error ? err.message : err))
}
