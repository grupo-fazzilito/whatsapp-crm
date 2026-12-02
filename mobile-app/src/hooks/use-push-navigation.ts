import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import type { PushData } from '@/lib/push';
import { useSession } from '@/providers/session';

/** Tapping a notification opens its chat or order (switching business first if needed). */
export function usePushNavigation() {
  const { status, workspace, memberships, selectWorkspace } = useSession();
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (status !== 'ready' || !response) return;
    const id = response.notification.request.identifier;
    if (handled.current === id) return;
    const data = (response.notification.request.content.data ?? {}) as PushData;
    const go = () => {
      handled.current = id;
      if (data.conversationId) router.push({ pathname: '/conversation/[id]', params: { id: data.conversationId } });
      else if (data.orderId) router.push({ pathname: '/order/[id]', params: { id: data.orderId } });
    };
    if (data.workspaceId && data.workspaceId !== workspace?.id) {
      if (!memberships.some((m) => m.workspace.id === data.workspaceId)) return;
      handled.current = id;
      // After the switch the session reloads and this effect runs again with the right business.
      selectWorkspace(data.workspaceId)
        .then(() => {
          handled.current = null;
        })
        .catch(() => {});
      return;
    }
    go();
  }, [status, response, workspace?.id, memberships, selectWorkspace]);
}
