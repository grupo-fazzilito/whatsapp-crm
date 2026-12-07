import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import EventSource from 'react-native-sse';

import { authCookieHeader } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { keys } from '@/lib/queries';
import type { RealtimeChange } from '@/lib/types';

/**
 * Live updates from GET /api/realtime (Server-Sent Events) while the app is
 * in the foreground. Changes invalidate the cached inbox queries; closed in
 * the background (push notifications cover that later).
 */
export function useRealtime(workspaceId: string | null) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!workspaceId) return;
    let es: EventSource<'change' | 'ready'> | null = null;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const pending = new Set<string>();

    // Bursts (a message updates the conversation too) → one refetch per key.
    const flush = () => {
      timer = null;
      for (const k of pending) {
        if (k === 'conversations') qc.invalidateQueries({ queryKey: keys.conversations });
        else if (k === 'orders') qc.invalidateQueries({ queryKey: keys.orders });
        else if (k === 'notifications') qc.invalidateQueries({ queryKey: ['notifications'] });
        else if (k === 'crm') {
          qc.invalidateQueries({ queryKey: ['contact'] });
          qc.invalidateQueries({ queryKey: ['tasks'] });
          qc.invalidateQueries({ queryKey: ['deals'] });
        } else qc.invalidateQueries({ queryKey: keys.messages(k) });
      }
      pending.clear();
    };
    const schedule = (k: string) => {
      pending.add(k);
      if (!timer) timer = setTimeout(flush, 300);
    };

    const open = async () => {
      if (es || cancelled) return;
      const cookie = await authCookieHeader();
      if (cancelled) return;
      es = new EventSource<'change' | 'ready'>(`${API_URL}/api/realtime`, {
        headers: { cookie, accept: 'text/event-stream' },
        pollingInterval: 3000,
      });
      es.addEventListener('change', (ev) => {
        if (!ev.data) return;
        try {
          const change = JSON.parse(ev.data) as RealtimeChange<{ conversation_id?: string }>;
          if (change.table === 'messages') {
            const conv = change.new.conversation_id ?? change.old.conversation_id;
            if (conv) schedule(conv);
            schedule('conversations');
          } else if (change.table === 'conversations' || change.table === 'contacts') {
            schedule('conversations');
          } else if (change.table === 'orders') {
            schedule('orders');
          } else if (change.table === 'notifications') {
            schedule('notifications');
          } else if (change.table === 'tasks' || change.table === 'deals') {
            schedule('crm');
          }
        } catch {
          // ignore malformed events
        }
      });
      // Missed events while reconnecting: refetch once the stream is back.
      es.addEventListener('ready', () => qc.invalidateQueries({ queryKey: keys.conversations }));
    };
    const close = () => {
      es?.removeAllEventListeners();
      es?.close();
      es = null;
    };

    open();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        open();
        qc.invalidateQueries();
      } else if (state === 'background') close();
    });

    return () => {
      cancelled = true;
      sub.remove();
      close();
      if (timer) clearTimeout(timer);
    };
  }, [workspaceId, qc]);
}
