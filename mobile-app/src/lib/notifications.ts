import { useQuery } from '@tanstack/react-query';
import type { Href } from 'expo-router';

import { api } from './api';
import { useAction } from './queries';

/** The web's bell (../src/components/notifications/notification-bell.tsx). */
export interface AppNotification {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  conversation_id: string | null;
  read_at: string | null;
  created_at: string;
}

export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<{ notifications: AppNotification[]; unread: number }>('/api/notifications?limit=30'),
    refetchInterval: 60_000,
    enabled,
  });
}

export function useMarkNotificationsRead() {
  return useAction(
    (v: { ids: string[] } | { all: true }) => api('/api/notifications', { method: 'PATCH', body: v }),
    () => [['notifications']],
  );
}

/** A notification's web link → the app screen that shows it (null: no screen). */
export function notificationHref(link: string | null, conversationId?: string | null): Href | null {
  if (conversationId) return { pathname: '/conversation/[id]', params: { id: conversationId } };
  if (!link || !link.startsWith('/')) return null;
  const url = new URL(link, 'https://x');
  const q = (k: string) => url.searchParams.get(k);
  const path = url.pathname;
  if (path.startsWith('/inbox')) {
    const c = q('c') ?? q('conversation') ?? q('id');
    return c ? { pathname: '/conversation/[id]', params: { id: c } } : '/';
  }
  if (path.startsWith('/orders')) {
    const o = q('order') ?? path.split('/')[2];
    return o ? { pathname: '/order/[id]', params: { id: o } } : '/orders';
  }
  if (path.startsWith('/contacts/')) return { pathname: '/contact/[id]', params: { id: path.split('/')[2] } };
  const screens: Record<string, Href> = {
    '/tasks': '/tasks',
    '/pipelines': '/pipelines',
    '/posts': '/posts',
    '/captures': '/captures',
    '/support': '/support',
    '/dashboard': '/dashboard',
    '/broadcasts': '/broadcasts',
    '/channels': '/channels',
    '/agents': '/agents',
  };
  const key = Object.keys(screens).find((k) => path === k || path.startsWith(`${k}/`));
  if (key) return screens[key];
  if (path.startsWith('/settings')) return '/settings';
  return null;
}
