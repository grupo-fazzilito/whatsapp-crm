// Notification texts, written in the workspace's language when the
// notification is created (they are stored, not re-translated).

type Lang = 'es' | 'en'

const TEXT = {
  es: {
    mention: '{actor} te mencionó en una nota',
    assigned: '{actor} te asignó una conversación',
    autoAssigned: 'Se te asignó una conversación nueva',
    transferred: '{actor} te transfirió una conversación',
    teamTransferred: '{actor} transfirió una conversación al equipo {team}',
    handoverToYou: 'La IA te pasó una conversación',
    handoverTeam: 'Atención requerida: la IA pasó una conversación',
    accessRequested: '{actor} pide acceso para escribir en tu chat',
    accessEntered: '{actor} entró a escribir en tu chat',
    snoozeOver: 'Volvió una conversación que pospusiste',
    someone: 'Alguien',
    customer: 'Cliente',
  },
  en: {
    mention: '{actor} mentioned you in a note',
    assigned: '{actor} assigned you a conversation',
    autoAssigned: 'A new conversation was assigned to you',
    transferred: '{actor} transferred a conversation to you',
    teamTransferred: '{actor} transferred a conversation to the {team} team',
    handoverToYou: 'The AI handed you a conversation',
    handoverTeam: 'Attention needed: the AI handed over a conversation',
    accessRequested: '{actor} asks to write in your chat',
    accessEntered: '{actor} joined your chat to write',
    snoozeOver: 'A conversation you snoozed is back',
    someone: 'Someone',
    customer: 'Customer',
  },
} as const

export type NotificationTextKey = keyof (typeof TEXT)['es']

export function notificationText(
  locale: string | null | undefined,
  key: NotificationTextKey,
  vars: Record<string, string> = {},
): string {
  const lang: Lang = locale === 'en' ? 'en' : 'es'
  return TEXT[lang][key].replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')
}

/** One-line preview for a notification body. */
export function snippet(text: string | null | undefined, max = 140): string {
  const t = (text ?? '').replace(/\s+/g, ' ').trim()
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t
}
