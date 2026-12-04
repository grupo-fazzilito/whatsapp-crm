// Satisfaction survey (CSAT) rules: settings, texts and how a customer's
// answer is read. Pure (client and server). Server side: ./csat.ts.
//
// The business turns it on in Settings → Teams (settings.inbox.csat). It is
// free: no credits are used for the survey nor the thanks.

export const MAX_QUESTION_LENGTH = 300
/** The survey waits this long for the rating. */
export const CSAT_ANSWER_MS = 24 * 60 * 60 * 1000
/** After the rating, the customer's next message within this time is the comment. */
export const CSAT_COMMENT_MS = 30 * 60 * 1000
/** WhatsApp (and Meta) only allow free-form messages this long after the customer wrote. */
export const CUSTOMER_WINDOW_MS = 24 * 60 * 60 * 1000

type Lang = 'es' | 'en'
const lang = (locale: string | null | undefined): Lang => (locale === 'en' ? 'en' : 'es')

const TEXTS: Record<Lang, { question: string; button: string; labels: string[]; thanks: string; askComment: string; thanksComment: string }> = {
  es: {
    question: '¿Cómo calificarías la atención que recibiste? Responde del 1 al 5.',
    button: 'Calificar',
    labels: ['Muy mala', 'Mala', 'Regular', 'Buena', 'Excelente'],
    thanks: '¡Gracias por tu respuesta!',
    askComment: '¡Gracias por tu respuesta! Si quieres, cuéntanos en un mensaje qué podemos mejorar.',
    thanksComment: '¡Gracias! Lo tendremos en cuenta.',
  },
  en: {
    question: 'How would you rate the help you received? Reply from 1 to 5.',
    button: 'Rate',
    labels: ['Very poor', 'Poor', 'Okay', 'Good', 'Excellent'],
    thanks: 'Thanks for your answer!',
    askComment: 'Thanks for your answer! If you like, tell us in a message what we could do better.',
    thanksComment: 'Thank you! We will take it into account.',
  },
}

export function csatTexts(locale: string | null | undefined) {
  return TEXTS[lang(locale)]
}

export interface CsatSettings {
  enabled: boolean
  /** The business's own question; empty = the default one in its language. */
  question: string
}

export function defaultCsatQuestion(locale: string | null | undefined): string {
  return TEXTS[lang(locale)].question
}

/** settings.inbox.csat, cleaned (off unless the business turned it on). */
export function csatSettingsOf(settings: unknown): CsatSettings {
  const inbox = ((settings as Record<string, unknown> | null)?.inbox ?? {}) as Record<string, unknown>
  const raw = (inbox.csat ?? {}) as Record<string, unknown>
  return cleanCsatSettings(raw)
}

export function cleanCsatSettings(raw: unknown): CsatSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const question = typeof r.question === 'string' ? r.question.replace(/[ \t]+/g, ' ').trim().slice(0, MAX_QUESTION_LENGTH) : ''
  return { enabled: r.enabled === true, question }
}

/** Interactive reply id of a rating option. */
export function ratingReplyId(surveyId: string, rating: number): string {
  return `csat:${surveyId}:${rating}`
}

const KEYCAPS: Record<string, number> = { '1️⃣': 1, '2️⃣': 2, '3️⃣': 3, '4️⃣': 4, '5️⃣': 5 }

/**
 * The rating in a customer's answer, or null when it isn't one: the tapped
 * option ("csat:<id>:4"), a bare number ("4", "4/5", "4."), a keycap (4️⃣) or
 * 1–5 stars (⭐⭐⭐⭐). Anything else is a new message, not an answer.
 */
export function parseRating(text: string | null | undefined, replyId?: string | null): number | null {
  if (replyId?.startsWith('csat:')) {
    const n = Number(replyId.split(':')[2])
    return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null
  }
  const s = (text ?? '').trim()
  if (!s) return null
  const num = /^([1-5])(?:\s*\/\s*5)?\s*[.!]?$/.exec(s)
  if (num) return Number(num[1])
  if (KEYCAPS[s]) return KEYCAPS[s]
  const stars = s.replace(/️/g, '')
  if (/^(?:⭐|★){1,5}$/u.test(stars)) return [...stars].length
  return null
}

/** Whether a close reason means nobody should be asked (spam, wrong number). */
export function skipsSurvey(reason: string | null | undefined): boolean {
  return !!reason && /spam|equivocad|wrong number/i.test(reason)
}

/** Satisfied = rated 4 or 5. */
export const isSatisfied = (rating: number) => rating >= 4
