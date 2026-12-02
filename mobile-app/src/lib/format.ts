const LOCALE = 'es-PE';

/** "14:05" today, "Ayer", weekday this week, otherwise "12/11/26". */
export function listTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (days === 0) return d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
  if (days === 1) return 'Ayer';
  if (days < 7) return capitalize(d.toLocaleDateString(LOCALE, { weekday: 'long' }));
  return d.toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit', year: '2-digit' });
}

export function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
}

/** Day separator in the thread: "Hoy", "Ayer", "lunes 30 de noviembre". */
export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const t = listTime(iso);
  if (t === 'Ayer') return t;
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Hoy';
  return capitalize(
    d.toLocaleDateString(LOCALE, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
    }),
  );
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Hours a business can reply after the customer's last message (../src/lib/channels/capabilities.ts). */
const REPLY_WINDOW_HOURS: Record<string, number | null> = {
  whatsapp: 24,
  messenger: 24,
  instagram: 24,
  tiktok: 48,
  telegram: null,
  webchat: null,
};

export interface ReplyWindow {
  applies: boolean;
  expired: boolean;
  /** "Quedan 5 h", "Quedan 20 min", "Ventana cerrada". */
  label: string;
}

export function replyWindow(channel: string | null, lastCustomerAt: string | null, now = Date.now()): ReplyWindow {
  const hours = channel ? (REPLY_WINDOW_HOURS[channel] ?? null) : null;
  if (hours == null) return { applies: false, expired: false, label: '' };
  if (!lastCustomerAt) return { applies: true, expired: true, label: 'Ventana cerrada' };
  const left = Math.floor((hours * 3_600_000 - (now - new Date(lastCustomerAt).getTime())) / 60_000);
  if (left <= 0) return { applies: true, expired: true, label: 'Ventana cerrada' };
  return {
    applies: true,
    expired: false,
    label: left >= 60 ? `Quedan ${Math.floor(left / 60)} h` : `Quedan ${left} min`,
  };
}

/** Due date of a task: "hoy", "mañana" or the weekday and date. */
export function dueLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (d.toDateString() === now.toDateString()) return 'hoy';
  if (d.toDateString() === tomorrow.toDateString()) return 'mañana';
  return d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
}
