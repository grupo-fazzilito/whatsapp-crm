import 'server-only'
import { completeJson, parseJsonLoose } from '@/lib/ai/llm'
import { loadBusinessContext } from '@/lib/ai/context'
import { TONE_TEXT, businessBlock } from '@/lib/ai/assist/service'

// A comment answered by the AI (a rule with "Responder con IA"): one public
// reply written from the comment and the business's facts, in the voice of
// the account's agent. Charged by the caller as one 'comment_reply'.

const SCHEMA = { type: 'object', properties: { reply: { type: 'string' } }, required: ['reply'] }

export interface CommentReplyInput {
  workspaceId: string
  /** The channel's AI agent, if it has one (its persona, tone and instructions). */
  agentId: string | null
  platform: 'instagram' | 'messenger' | 'tiktok'
  comment: string
  authorName: string | null
  /** The rule's fixed replies, as a reference for what to say. */
  examples: string[]
  /** Whether the person also gets a private message (the reply can point to it). */
  privateMessage: boolean
  maxChars: number
}

export function commentReplyPrompt(i: CommentReplyInput & { business: string; persona: { name: string; persona: string | null; tone: string; instructions: string | null; language: string } | null }): { system: string; user: string } {
  const es = (i.persona?.language ?? 'es') !== 'en'
  const network = i.platform === 'messenger' ? 'Facebook' : i.platform === 'tiktok' ? 'TikTok' : 'Instagram'
  const system = [
    `You answer a public comment on the business's ${network} post. Language: ${es ? 'Spanish (neutral Latin American), or the language of the comment' : 'English, or the language of the comment'}.`,
    i.persona ? `You are ${i.persona.name}${i.persona.persona ? `: ${i.persona.persona.slice(0, 400)}` : ''}. Tone: ${i.persona.tone}.` : 'Tone: friendly and warm.',
    i.persona?.instructions ? `Business instructions: ${i.persona.instructions.slice(0, 1200)}` : '',
    'Rules:',
    '- One or two short sentences. It is public: never ask for or reveal personal data, never quote private prices or conditions that are not in the facts.',
    '- Use only the business facts below. If the answer is not there, invite the person to write by private message.',
    i.privateMessage ? '- The person also gets a private message from us right now: you may say "te escribimos por DM" / "check your DMs".' : '',
    '- No hashtags, no links, at most one emoji.',
    `- At most ${i.maxChars} characters.`,
    'Answer only JSON: {"reply": "..."}',
    '',
    'BUSINESS FACTS:',
    i.business,
  ].filter(Boolean).join('\n')
  const user = [
    i.authorName ? `Comment by ${i.authorName}:` : 'Comment:',
    i.comment.slice(0, 1000),
    i.examples.length ? `\nReplies the business wrote for this kind of comment (use them as a guide, don't copy literally):\n${i.examples.slice(0, 5).map((e) => `- ${e.slice(0, 300)}`).join('\n')}` : '',
  ].filter(Boolean).join('\n')
  return { system, user }
}

/** The AI's reply, or null when it couldn't write one (the caller falls back to the fixed reply). */
export async function writeCommentReply(i: CommentReplyInput): Promise<string | null> {
  const ctx = await loadBusinessContext(i.workspaceId)
  if (!ctx) return null
  const agent = i.agentId ? (ctx.agents.find((a) => a.id === i.agentId) ?? null) : null
  const p = commentReplyPrompt({
    ...i,
    business: businessBlock(ctx),
    persona: agent ? { name: agent.name, persona: agent.persona, tone: TONE_TEXT[agent.tone] ?? agent.tone, instructions: agent.instructions, language: agent.language } : null,
  })
  try {
    const raw = await completeJson({
      system: p.system,
      turns: [{ role: 'user', content: p.user }],
      schema: SCHEMA,
      model: agent?.model ?? null,
      temperature: 0.5,
      timeoutMs: 20_000,
      meter: { workspaceId: i.workspaceId, purpose: 'comment_reply', aiAgentId: agent?.id ?? null },
    })
    const reply = parseJsonLoose<{ reply?: unknown }>(raw)?.reply
    return typeof reply === 'string' && reply.trim() ? reply.trim().slice(0, i.maxChars) : null
  } catch (err) {
    console.error('[comments] AI reply failed:', err instanceof Error ? err.message : err)
    return null
  }
}
