/** Spanish UI labels, same wording as the web (../src/i18n/messages/es). */
import type { InboxView, SortMode } from './inbox/filters';
import type { Priority } from './inbox/types';
import type { Member, OrderStatus, PaymentStatus } from './types';

export const VIEW_LABELS: Record<InboxView, string> = {
  all: 'Todas',
  attention: 'Atención',
  mine: 'Mías',
  unassigned: 'Sin asignar',
  resolved: 'Resueltas',
};

export const SORT_LABELS: Record<SortMode, string> = {
  recent: 'Más recientes',
  priority: 'Prioridad (urgentes primero)',
  waiting: 'Esperando respuesta (más antiguo primero)',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  urgent: 'Urgente',
  high: 'Alta',
  normal: 'Normal',
  low: 'Baja',
};

export const PRIORITY_COLORS: Record<Priority, string> = {
  urgent: '#ef4444',
  high: '#f59e0b',
  normal: '#64748b',
  low: '#94a3b8',
};

export const STATUS_LABELS: Record<string, string> = {
  open: 'Abierta',
  pending: 'Pendiente',
  closed: 'Resuelta',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Nuevo',
  confirmed: 'Confirmado',
  preparing: 'En preparación',
  ready: 'Listo',
  shipped: 'En camino',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: '#3b82f6',
  confirmed: '#8b5cf6',
  preparing: '#f59e0b',
  ready: '#10b981',
  shipped: '#06b6d4',
  delivered: '#22c55e',
  cancelled: '#94a3b8',
};

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Pago pendiente',
  awaiting_proof: 'Esperando comprobante',
  proof_received: 'Por verificar',
  paid: 'Pagado',
  refunded: 'Reembolsado',
};

export const FULFILLMENT_LABELS: Record<string, string> = {
  pickup: 'Recojo en tienda',
  delivery: 'Delivery',
  dine_in: 'En el local',
};

/** S/ 12.50 for soles (Peru first); Intl for other currencies. */
export function money(amount: number, currency: string | null | undefined): string {
  const cur = (currency || 'PEN').toUpperCase();
  const n = Number(amount) || 0;
  if (cur === 'PEN') return `S/ ${n.toFixed(2)}`;
  if (cur === 'USD') return `US$ ${n.toFixed(2)}`;
  try {
    return new Intl.NumberFormat('es-PE', { style: 'currency', currency: cur }).format(n);
  } catch {
    return `${cur} ${n.toFixed(2)}`;
  }
}

export function memberName(m: Pick<Member, 'full_name' | 'email'> | null | undefined): string {
  return m?.full_name?.trim() || m?.email || 'Sin nombre';
}
