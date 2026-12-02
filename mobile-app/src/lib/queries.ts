import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from './api';
import type { Conversation, MeResponse, Message, WorkspacesResponse } from './types';

export const keys = {
  me: ['me'] as const,
  workspaces: ['workspaces'] as const,
  conversations: ['conversations'] as const,
  messages: (id: string) => ['messages', id] as const,
};

export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: () => api<MeResponse>('/api/me') });
}

export function useWorkspaces(enabled = true) {
  return useQuery({ queryKey: keys.workspaces, queryFn: () => api<WorkspacesResponse>('/api/workspaces'), enabled });
}

export function useConversations() {
  return useQuery({
    queryKey: keys.conversations,
    queryFn: async () => (await api<{ conversations: Conversation[] }>('/api/inbox/conversations')).conversations,
  });
}

export function useMessages(conversationId: string) {
  return useQuery({
    queryKey: keys.messages(conversationId),
    queryFn: async () =>
      (await api<{ messages: Message[] }>(`/api/inbox/conversations/${conversationId}/messages`)).messages,
  });
}

/** Unread count to 0 (server and the cached list). */
export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (conversationId: string) =>
      api<{ ok: boolean }>(`/api/inbox/conversations/${conversationId}/read`, { method: 'POST' }),
    onMutate: (conversationId) => {
      qc.setQueryData<Conversation[]>(keys.conversations, (list) =>
        list?.map((c) => (c.id === conversationId ? { ...c, unread_count: 0 } : c)),
      );
    },
  });
}

/** Text reply through the conversation's channel (POST /api/whatsapp/send). */
export function useSendText(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      api<{ success: boolean; message_id: string }>('/api/whatsapp/send', {
        body: { conversation_id: conversationId, message_type: 'text', content_text: text },
      }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: keys.messages(conversationId) });
      qc.invalidateQueries({ queryKey: keys.conversations });
    },
  });
}
