// Satisfaction survey (CSAT) in Reportes: surveys sent in the range, how
// many were answered, the average and the share of satisfied customers
// (4 or 5), by agent, plus the latest comments. Pure.
import { isSatisfied } from '@/lib/inbox/csat-rules'
import type { CsatStats } from './types'

export interface CsatRow {
  conversation_id: string
  agent_id: string | null
  rating: number | null
  comment: string | null
  answered_at: Date | string | null
}

const COMMENTS = 10

const iso = (v: Date | string) => (v instanceof Date ? v.toISOString() : String(v))
const avg = (sum: number, count: number) => (count ? Math.round((sum / count) * 10) / 10 : null)

export function summarizeCsat(rows: CsatRow[], agentName: (id: string) => string | null): CsatStats {
  const byRating = [0, 0, 0, 0, 0]
  const agents = new Map<string, { answered: number; sum: number; satisfied: number }>()
  let answered = 0
  let sum = 0
  let satisfied = 0
  for (const r of rows) {
    if (r.rating === null || r.rating < 1 || r.rating > 5) continue
    answered++
    sum += r.rating
    byRating[r.rating - 1]++
    if (isSatisfied(r.rating)) satisfied++
    if (r.agent_id) {
      const a = agents.get(r.agent_id) ?? { answered: 0, sum: 0, satisfied: 0 }
      a.answered++
      a.sum += r.rating
      if (isSatisfied(r.rating)) a.satisfied++
      agents.set(r.agent_id, a)
    }
  }
  const comments = rows
    .filter((r) => r.rating !== null && r.comment && r.answered_at)
    .sort((a, b) => iso(b.answered_at!).localeCompare(iso(a.answered_at!)))
    .slice(0, COMMENTS)
    .map((r) => ({
      conversationId: r.conversation_id,
      rating: r.rating!,
      comment: r.comment!,
      at: iso(r.answered_at!),
      agent: r.agent_id ? agentName(r.agent_id) : null,
    }))
  return {
    sent: rows.length,
    answered,
    responseRate: rows.length ? answered / rows.length : null,
    average: avg(sum, answered),
    satisfied,
    satisfiedRate: answered ? satisfied / answered : null,
    byRating,
    byAgent: [...agents.entries()]
      .map(([id, a]) => ({ agentId: id, name: agentName(id), answered: a.answered, average: avg(a.sum, a.answered), satisfiedRate: a.satisfied / a.answered }))
      .sort((x, y) => y.answered - x.answered),
    comments,
  }
}
