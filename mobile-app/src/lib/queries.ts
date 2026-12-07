import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';

import { api } from './api';
import type { WidgetId } from './dashboard';
import type {
  AiAgent,
  BillingStatus,
  ChannelSummary,
  ContactOrders,
  ContactPanel,
  ContactRecord,
  Conversation,
  CustomValues,
  DashboardKpis,
  Deal,
  Directory,
  MeResponse,
  Message,
  MessageTemplate,
  MetaUsage,
  Order,
  OrderDetail,
  PipelineDeal,
  Pipelines,
  QuickReply,
  Tag,
  Task,
  Team,
  WorkspacesResponse,
} from './types';

export const keys = {
  me: ['me'] as const,
  workspaces: ['workspaces'] as const,
  conversations: ['conversations'] as const,
  messages: (id: string) => ['messages', id] as const,
  directory: ['directory'] as const,
  teams: ['teams'] as const,
  tags: ['tags'] as const,
  contact: (id: string) => ['contact', id] as const,
  contactPanel: (id: string) => ['contact', id, 'panel'] as const,
  contactOrders: (id: string) => ['contact', id, 'orders'] as const,
  customValues: (id: string) => ['contact', id, 'custom'] as const,
  contactDeals: (id: string) => ['contact', id, 'deals'] as const,
  contactTasks: (id: string) => ['contact', id, 'tasks'] as const,
  pipelines: ['pipelines'] as const,
  quickReplies: ['quick-replies'] as const,
  templates: (channelId: string | null) => ['templates', channelId] as const,
  orders: ['orders'] as const,
  order: (id: string) => ['orders', id] as const,
  pendingOrders: ['orders', 'pending-count'] as const,
  agents: ['agents'] as const,
  tasks: (status: string, mine: boolean) => ['tasks', status, mine] as const,
  contacts: (search: string) => ['contacts', search] as const,
  dashboard: (ids: string) => ['dashboard', 'kpis', ids] as const,
  dashboardLayout: ['dashboard', 'layout'] as const,
  pipelineDeals: (id: string) => ['deals', id] as const,
};

const LONG = 5 * 60_000;

export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: () => api<MeResponse>('/api/me') });
}

export function useWorkspaces(enabled = true) {
  return useQuery({ queryKey: keys.workspaces, queryFn: () => api<WorkspacesResponse>('/api/workspaces'), enabled });
}

export function useConversations(enabled = true) {
  return useQuery({
    queryKey: keys.conversations,
    queryFn: async () => (await api<{ conversations: Conversation[] }>('/api/inbox/conversations')).conversations,
    enabled,
  });
}

export function useMessages(conversationId: string) {
  return useQuery({
    queryKey: keys.messages(conversationId),
    queryFn: async () =>
      (await api<{ messages: Message[] }>(`/api/inbox/conversations/${conversationId}/messages`)).messages,
  });
}

/** Channels, AI agents and members of the business. */
export function useDirectory() {
  return useQuery({ queryKey: keys.directory, queryFn: () => api<Directory>('/api/inbox/directory'), staleTime: LONG });
}

export function useTeams() {
  return useQuery({
    queryKey: keys.teams,
    queryFn: async () => (await api<{ teams: Team[] }>('/api/teams')).teams,
    staleTime: LONG,
  });
}

export function useTags() {
  return useQuery({
    queryKey: keys.tags,
    queryFn: async () => (await api<{ tags: Tag[] }>('/api/inbox/tags')).tags,
    staleTime: LONG,
  });
}

export function useContact(id: string | null | undefined) {
  return useQuery({
    queryKey: keys.contact(id ?? ''),
    queryFn: async () => (await api<{ contact: ContactRecord }>(`/api/crm/contacts/${id}`)).contact,
    enabled: !!id,
  });
}

export function useContactPanel(id: string | null | undefined) {
  return useQuery({
    queryKey: keys.contactPanel(id ?? ''),
    queryFn: () => api<ContactPanel>(`/api/inbox/contacts/${id}`),
    enabled: !!id,
  });
}

export function useContactOrders(id: string | null | undefined) {
  return useQuery({
    queryKey: keys.contactOrders(id ?? ''),
    queryFn: () => api<ContactOrders>(`/api/inbox/contacts/${id}/orders`),
    enabled: !!id,
  });
}

export function useCustomValues(id: string | null | undefined) {
  return useQuery({
    queryKey: keys.customValues(id ?? ''),
    queryFn: () => api<CustomValues>(`/api/crm/contacts/${id}/custom-values`),
    enabled: !!id,
  });
}

export function usePipelines() {
  return useQuery({ queryKey: keys.pipelines, queryFn: () => api<Pipelines>('/api/crm/pipelines'), staleTime: LONG });
}

export function useContactDeals(id: string | null | undefined) {
  return useQuery({
    queryKey: keys.contactDeals(id ?? ''),
    queryFn: async () => (await api<{ deals: Deal[] }>(`/api/crm/contacts/${id}/deals?status=open&limit=20`)).deals,
    enabled: !!id,
  });
}

export function useContactTasks(id: string | null | undefined) {
  return useQuery({
    queryKey: keys.contactTasks(id ?? ''),
    queryFn: async () => (await api<{ tasks: Task[] }>(`/api/tasks?status=open&contact_id=${id}&limit=20`)).tasks,
    enabled: !!id,
  });
}

export function useQuickReplies() {
  return useQuery({
    queryKey: keys.quickReplies,
    queryFn: async () => (await api<{ quick_replies: QuickReply[] }>('/api/quick-replies')).quick_replies,
    staleTime: LONG,
  });
}

export function useTemplates(channelId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: keys.templates(channelId),
    queryFn: async () =>
      (
        await api<{ templates: MessageTemplate[] }>(
          `/api/inbox/templates${channelId ? `?channel_id=${channelId}` : ''}`,
        )
      ).templates,
    enabled,
    staleTime: LONG,
  });
}

export function useOrders() {
  return useQuery({
    queryKey: keys.orders,
    queryFn: () => api<{ orders: Order[]; truncated: boolean }>('/api/orders'),
  });
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: keys.order(id),
    queryFn: async () => (await api<{ order: OrderDetail }>(`/api/orders/${id}`)).order,
  });
}

export function usePendingOrders(enabled = true) {
  return useQuery({
    queryKey: keys.pendingOrders,
    queryFn: async () => (await api<{ count: number }>('/api/orders/pending-count')).count,
    enabled,
  });
}

export function useAgents() {
  return useQuery({
    queryKey: keys.agents,
    queryFn: async () => (await api<{ agents: AiAgent[] }>('/api/agents')).agents,
  });
}

// ---- Mutations ------------------------------------------------------------------

/** A write that refreshes `invalidate` when it settles. */
export function useAction<V, R = unknown>(fn: (v: V) => Promise<R>, invalidate: (v: V) => QueryKey[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: (_d, _e, v) => {
      for (const k of invalidate(v)) qc.invalidateQueries({ queryKey: k });
    },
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

export type SendBody = {
  message_type: 'text' | 'template' | 'image' | 'video' | 'audio' | 'document';
  content_text?: string;
  media_url?: string;
  template_name?: string;
  template_params?: string[];
  template_language?: string;
};

/** Reply through the conversation's channel (POST /api/whatsapp/send). */
export function useSend(conversationId: string) {
  return useAction(
    (body: SendBody) =>
      api<{ success: boolean; message_id: string }>('/api/whatsapp/send', {
        body: { conversation_id: conversationId, ...body },
      }),
    () => [keys.messages(conversationId), keys.conversations],
  );
}

/** Internal note (only the team sees it). */
export function useAddNote(conversationId: string) {
  return useAction(
    (text: string) => api(`/api/conversations/${conversationId}/notes`, { body: { text } }),
    () => [keys.messages(conversationId)],
  );
}

export type ConversationPatch = {
  status?: 'open' | 'pending' | 'closed';
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  assigned_agent_id?: string | null;
  team_id?: string | null;
  ai_paused_until?: 'pause' | 'resume';
  ai_agent_id?: string | null;
};

/** PATCH /api/conversations/[id], applied to the cached list right away. */
export function usePatchConversation(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: ConversationPatch) =>
      api<{ conversation: Partial<Conversation> }>(`/api/conversations/${conversationId}`, {
        method: 'PATCH',
        body: patch,
      }),
    onMutate: (patch) => {
      const prev = qc.getQueryData<Conversation[]>(keys.conversations);
      const local: Partial<Conversation> = {};
      if (patch.status) local.status = patch.status;
      if (patch.priority) local.priority = patch.priority;
      if (patch.assigned_agent_id !== undefined) local.assigned_agent_id = patch.assigned_agent_id;
      if (patch.team_id !== undefined) local.team_id = patch.team_id;
      if (patch.ai_agent_id !== undefined) local.ai_agent_id = patch.ai_agent_id;
      if (patch.status === 'closed') local.needs_human_since = null;
      if (patch.ai_paused_until === 'resume') {
        local.ai_paused_until = null;
        local.needs_human_since = null;
      }
      qc.setQueryData<Conversation[]>(keys.conversations, (list) =>
        list?.map((c) => (c.id === conversationId ? { ...c, ...local } : c)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(keys.conversations, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.conversations }),
  });
}

export function useTransfer(conversationId: string) {
  return useAction(
    (body: { to_user_id?: string; team_id?: string; reason?: string }) =>
      api(`/api/conversations/${conversationId}/transfer`, { body }),
    () => [keys.conversations, keys.messages(conversationId)],
  );
}

export function useConversationTag(conversationId: string) {
  return useAction(
    ({ tagId, on }: { tagId: string; on: boolean }) =>
      on
        ? api(`/api/conversations/${conversationId}/tags`, { body: { tag_id: tagId } })
        : api(`/api/conversations/${conversationId}/tags?tag_id=${tagId}`, { method: 'DELETE' }),
    () => [keys.conversations],
  );
}

export function useContactTag(contactId: string) {
  return useAction(
    ({ tagId, on }: { tagId: string; on: boolean }) =>
      api(`/api/crm/contacts/${contactId}/tags`, { method: on ? 'POST' : 'DELETE', body: { tag_id: tagId } }),
    () => [keys.contactPanel(contactId), keys.conversations],
  );
}

export function useUpdateContact(contactId: string) {
  return useAction(
    (body: { name?: string; phone?: string; email?: string; company?: string }) =>
      api(`/api/crm/contacts/${contactId}`, { method: 'PATCH', body }),
    () => [keys.contact(contactId), keys.conversations],
  );
}

export function useSaveCustomValues(contactId: string) {
  return useAction(
    (values: Record<string, string>) =>
      api(`/api/crm/contacts/${contactId}/custom-values`, { method: 'PUT', body: { values } }),
    () => [keys.customValues(contactId)],
  );
}

export function useAddContactNote(contactId: string) {
  return useAction(
    (note_text: string) => api(`/api/inbox/contacts/${contactId}/notes`, { body: { note_text } }),
    () => [keys.contactPanel(contactId)],
  );
}

export function useCreateDeal(contactId: string) {
  return useAction(
    (body: { pipeline_id: string; stage_id: string; title: string; value?: number; conversation_id?: string }) =>
      api('/api/crm/deals', { body: { ...body, contact_id: contactId } }),
    () => [keys.contactDeals(contactId), keys.contactPanel(contactId)],
  );
}

export function useMoveDeal(contactId: string) {
  return useAction(
    ({ deal, stageId }: { deal: Deal; stageId: string }) =>
      api(`/api/crm/deals/${deal.id}`, {
        method: 'PATCH',
        body: { pipeline_id: deal.pipeline_id, stage_id: stageId },
      }),
    () => [keys.contactDeals(contactId), keys.contactPanel(contactId)],
  );
}

export function useDealStatus(contactId: string) {
  return useAction(
    ({ id, status, reason, note }: { id: string; status: 'won' | 'lost' | 'open'; reason?: string; note?: string }) =>
      api(`/api/deals/${id}/status`, { body: { status, reason, note } }),
    () => [keys.contactDeals(contactId), keys.contactPanel(contactId)],
  );
}

export function useCreateTask(contactId: string) {
  return useAction(
    (body: { title: string; due_at?: string; conversation_id?: string }) =>
      api('/api/tasks', { body: { ...body, contact_id: contactId } }),
    () => [keys.contactTasks(contactId)],
  );
}

export function useCompleteTask(contactId: string) {
  return useAction(
    (taskId: string) => api(`/api/tasks/${taskId}/complete`, { body: {} }),
    () => [keys.contactTasks(contactId)],
  );
}

export function useOrderStatus(orderId: string) {
  return useAction(
    (body: { status: string; reason?: string }) => api(`/api/orders/${orderId}/status`, { body }),
    () => [keys.orders, keys.order(orderId), keys.pendingOrders],
  );
}

export function useOrderPaid(orderId: string) {
  return useAction(
    () => api(`/api/orders/${orderId}/paid`, { body: {} }),
    () => [keys.orders, keys.order(orderId)],
  );
}

export function useToggleAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      api(`/api/agents/${id}`, { method: 'PATCH', body: { enabled } }),
    onMutate: ({ id, enabled }) => {
      const prev = qc.getQueryData<AiAgent[]>(keys.agents);
      qc.setQueryData<AiAgent[]>(keys.agents, (l) => l?.map((a) => (a.id === id ? { ...a, enabled } : a)));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(keys.agents, ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: keys.agents });
      qc.invalidateQueries({ queryKey: keys.directory });
    },
  });
}

export function useTasks(status: 'open' | 'done', mine: boolean) {
  return useQuery({
    queryKey: keys.tasks(status, mine),
    queryFn: async () =>
      (await api<{ tasks: Task[] }>(`/api/tasks?status=${status}${mine ? '&mine=1' : ''}&limit=300`)).tasks,
  });
}

export type TaskInput = {
  title: string;
  description?: string;
  due_at?: string | null;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  assignee_user_id?: string | null;
  contact_id?: string;
  conversation_id?: string;
  deal_id?: string;
};

export function useSaveTask() {
  return useAction(
    ({ id, ...body }: TaskInput & { id?: string }) =>
      id ? api(`/api/tasks/${id}`, { method: 'PATCH', body }) : api('/api/tasks', { body }),
    () => [['tasks'], ['contact']],
  );
}

export function useTaskDone() {
  return useAction(
    ({ id, result }: { id: string; result?: string }) => api(`/api/tasks/${id}/complete`, { body: { result } }),
    () => [['tasks'], ['contact']],
  );
}

export function useCancelTask() {
  return useAction(
    (id: string) => api(`/api/tasks/${id}`, { method: 'PATCH', body: { status: 'cancelled' } }),
    () => [['tasks'], ['contact']],
  );
}

// ---- Contacts -------------------------------------------------------------------

const CONTACTS_PAGE = 30;

/** Every contact of the business, newest first, 30 per page; `search` matches name, phone or email. */
export function useContactList(search: string) {
  return useInfiniteQuery({
    queryKey: keys.contacts(search),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api<{ contacts: ContactRecord[]; count: number; contact_tags: { contact_id: string; tag_id: string }[] }>(
        `/api/contacts?page=${pageParam}&page_size=${CONTACTS_PAGE}${search ? `&search=${encodeURIComponent(search)}` : ''}`,
      ),
    getNextPageParam: (last, all) => (all.length * CONTACTS_PAGE < last.count ? all.length : undefined),
  });
}

export function useCreateContact() {
  return useAction(
    (body: { phone: string; name?: string; email?: string; company?: string }) =>
      api<{ contact: { id: string } }>('/api/crm/contacts', { body }),
    () => [['contacts']],
  );
}

export function useDeleteContact() {
  return useAction(
    (id: string) => api(`/api/contacts/${id}`, { method: 'DELETE' }),
    () => [['contacts'], keys.conversations],
  );
}

// ---- Dashboard ------------------------------------------------------------------

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** The member's dashboard widgets (same layout as the web; default until customized). */
export function useDashboardLayout() {
  return useQuery({
    queryKey: keys.dashboardLayout,
    queryFn: () => api<{ widgets: WidgetId[]; customized: boolean }>('/api/dashboard/layout'),
  });
}

/** Save the layout; `null` goes back to the default. */
export function useSaveDashboardLayout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (widgets: WidgetId[] | null) =>
      api<{ widgets: WidgetId[]; customized: boolean }>('/api/dashboard/layout', { method: 'PUT', body: { widgets } }),
    onSuccess: (data) => qc.setQueryData(keys.dashboardLayout, data),
  });
}

/** KPI widgets; the server drops the ones this member may not see (admin, module, industry). */
export function useDashboard(ids: string[]) {
  const joined = ids.join(',');
  return useQuery({
    queryKey: keys.dashboard(joined),
    queryFn: async () =>
      (await api<{ data: DashboardKpis }>(`/api/dashboard/widgets?ids=${joined}&tz=${encodeURIComponent(tz())}`)).data,
    enabled: ids.length > 0,
  });
}

/** One section of GET /api/dashboard (series, pipeline, response-time, activity). */
export function useDashboardSection<T>(section: string, key: string, params: Record<string, string> = {}) {
  const qs = new URLSearchParams({ section, tz: tz(), ...params }).toString();
  return useQuery({
    queryKey: ['dashboard', 'section', qs],
    queryFn: async () => (await api<Record<string, T>>(`/api/dashboard?${qs}`))[key],
  });
}

export function useBillingStatus(enabled = true) {
  return useQuery({
    queryKey: ['billing', 'status'],
    queryFn: () => api<BillingStatus>('/api/billing/status'),
    enabled,
  });
}

export function useChannels() {
  return useQuery({
    queryKey: ['channels'],
    queryFn: () =>
      api<{ channels: ChannelSummary[]; features?: { tiktok?: boolean; tiktokConnect?: boolean } }>('/api/channels'),
    staleTime: LONG,
  });
}

export function useMetaUsage(enabled = true) {
  return useQuery({ queryKey: ['meta-usage'], queryFn: () => api<MetaUsage>('/api/reports/meta-usage'), enabled });
}

// ---- Pipelines ------------------------------------------------------------------

export function usePipelineDeals(pipelineId: string | null) {
  return useQuery({
    queryKey: keys.pipelineDeals(pipelineId ?? ''),
    queryFn: async () => (await api<{ deals: PipelineDeal[] }>(`/api/pipelines/${pipelineId}/deals`)).deals,
    enabled: !!pipelineId,
  });
}

const dealKeys = (): QueryKey[] => [['deals'], ['contact']];

export function useSaveDeal() {
  return useAction(
    ({
      id,
      ...body
    }: {
      id?: string;
      pipeline_id: string;
      stage_id: string;
      title: string;
      value?: number;
      currency?: string;
      contact_id?: string | null;
      assigned_to?: string | null;
      notes?: string | null;
      expected_close_date?: string | null;
      conversation_id?: string | null;
    }) => (id ? api(`/api/crm/deals/${id}`, { method: 'PATCH', body }) : api('/api/crm/deals', { body })),
    dealKeys,
  );
}

export function useSetDealStatus() {
  return useAction(
    ({ id, status, reason, note }: { id: string; status: 'won' | 'lost' | 'open'; reason?: string; note?: string }) =>
      api(`/api/deals/${id}/status`, { body: { status, reason, note } }),
    dealKeys,
  );
}

export function useDeleteDeal() {
  return useAction((id: string) => api(`/api/crm/deals/${id}`, { method: 'DELETE' }), dealKeys);
}
