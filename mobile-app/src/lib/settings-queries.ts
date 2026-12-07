// Queries and writes of Ajustes (same routes as the web's settings tabs).
import { useQuery, type QueryKey } from '@tanstack/react-query';

import { api } from './api';
import { keys, useAction } from './queries';
import type { AgentFull } from './agents';
import type { TemplateDraft, TemplateRow } from './template-model';
import type { CustomField, WorkspaceRole } from './types';

export interface TeamMember {
  id: string;
  user_id: string;
  role: WorkspaceRole;
  status: string;
  /** Sections an agent may open (null = all). */
  sections?: string[] | null;
  inbox_scope?: InboxScope;
  profile: { full_name: string | null; email: string | null; avatar_url: string | null } | null;
}

/** What an agent's inbox shows: every chat, only the ones assigned to them, or their groups' (web: Permisos). */
export type InboxScope = 'all' | 'assigned' | 'teams';

export interface Invitation {
  id: string;
  email: string;
  role: WorkspaceRole;
  inbox_scope?: InboxScope;
  expires_at: string;
}

export interface TagFull {
  id: string;
  name: string;
  color: string | null;
  ai_hint: string | null;
}

export interface TeamsData {
  teams: { id: string; name: string; description: string | null; member_ids?: string[] }[];
  members: {
    user_id: string;
    role: string;
    available: boolean;
    full_name: string;
    email: string;
    avatar_url: string | null;
  }[];
  settings: { auto_assign: 'off' | 'round_robin'; default_team_id: string | null };
}

export interface QuickReplyFull {
  id: string;
  shortcut: string;
  title: string;
  body: string;
  attachments: { path: string; url?: string; type: 'image' | 'video' | 'audio' | 'document'; name: string }[];
  created_by: string | null;
  is_shared: boolean;
}

// ---- Profile --------------------------------------------------------------------

export function useSaveProfile() {
  return useAction(
    async (body: { full_name: string; avatar_url: string | null; email?: string }) => {
      const { email, ...profile } = body;
      await api('/api/profile', { method: 'PATCH', body: profile });
      if (email) await api('/api/me/email', { method: 'PATCH', body: { email } });
    },
    () => [keys.me, keys.directory, ['members']],
  );
}

// ---- Members and invitations ----------------------------------------------------

export function useMembers() {
  return useQuery({
    queryKey: ['members'],
    queryFn: () => api<{ members: TeamMember[]; me: string | { user_id: string } }>('/api/workspaces/members'),
  });
}

export function useInvitations(enabled: boolean) {
  return useQuery({
    queryKey: ['invitations'],
    queryFn: async () => (await api<{ invitations: Invitation[] }>('/api/workspaces/invitations')).invitations,
    enabled,
  });
}

export function useInvite() {
  return useAction(
    (body: { email: string; role: 'admin' | 'agent'; inbox_scope?: InboxScope }) =>
      api<{ delivered: boolean; link?: string }>('/api/workspaces/invitations', { body }),
    () => [['invitations']],
  );
}

export function useRevokeInvitation() {
  return useAction(
    (id: string) => api(`/api/workspaces/invitations?id=${id}`, { method: 'DELETE' }),
    () => [['invitations']],
  );
}

export function useUpdateMember() {
  return useAction(
    (body: { memberId: string; role?: WorkspaceRole; status?: string; inbox_scope?: InboxScope }) =>
      api('/api/workspaces/members', { method: 'PATCH', body }),
    () => [['members'], keys.directory],
  );
}

export function useRemoveMember() {
  return useAction(
    (id: string) => api(`/api/workspaces/members?id=${id}`, { method: 'DELETE' }),
    () => [['members'], keys.directory],
  );
}

// ---- Groups (teams) ---------------------------------------------------------------

export function useTeamsData() {
  return useQuery({ queryKey: ['teams', 'full'], queryFn: () => api<TeamsData>('/api/teams') });
}

const teamKeys = () => [['teams'], keys.directory];

export function useSaveTeam() {
  return useAction(
    ({ id, ...body }: { id?: string; name: string; description: string; member_ids: string[] }) =>
      id ? api(`/api/teams/${id}`, { method: 'PATCH', body }) : api('/api/teams', { body }),
    teamKeys,
  );
}

export function useDeleteTeam() {
  return useAction((id: string) => api(`/api/teams/${id}`, { method: 'DELETE' }), teamKeys);
}

export function useTeamSettings() {
  return useAction(
    (patch: Partial<TeamsData['settings']>) => api('/api/teams/settings', { method: 'PATCH', body: patch }),
    teamKeys,
  );
}

export function useAvailability() {
  return useAction(
    (available: boolean) => api('/api/teams/availability', { method: 'PATCH', body: { available } }),
    teamKeys,
  );
}

// ---- Tags -------------------------------------------------------------------------

export function useTagList() {
  return useQuery({
    queryKey: ['tags', 'full'],
    queryFn: async () => (await api<{ tags: TagFull[] }>('/api/tags')).tags,
  });
}

export function useSaveTag() {
  return useAction(
    ({ id, ...body }: { id?: string; name: string; color: string; ai_hint: string | null }) =>
      id ? api(`/api/tags/${id}`, { method: 'PATCH', body }) : api('/api/tags', { body }),
    () => [['tags']],
  );
}

export function useDeleteTag() {
  return useAction(
    (id: string) => api(`/api/tags/${id}`, { method: 'DELETE' }),
    () => [['tags'], ['contact']],
  );
}

// ---- Custom fields ----------------------------------------------------------------

export function useCustomFields() {
  return useQuery({
    queryKey: ['custom-fields'],
    queryFn: async () => (await api<{ fields: CustomField[] }>('/api/crm/custom-fields')).fields,
  });
}

export function useSaveCustomField() {
  return useAction(
    ({ id, ...body }: { id?: string; field_name: string; field_type: string; field_options: string[] | null }) =>
      id ? api(`/api/crm/custom-fields/${id}`, { method: 'PATCH', body }) : api('/api/crm/custom-fields', { body }),
    () => [['custom-fields'], ['contact']],
  );
}

export function useDeleteCustomField() {
  return useAction(
    (id: string) => api(`/api/crm/custom-fields/${id}`, { method: 'DELETE' }),
    () => [['custom-fields'], ['contact']],
  );
}

// ---- Quick replies ----------------------------------------------------------------

export function useQuickReplyList() {
  return useQuery({
    queryKey: ['quick-replies', 'full'],
    queryFn: async () => (await api<{ quick_replies: QuickReplyFull[] }>('/api/quick-replies')).quick_replies,
  });
}

export function useSaveQuickReply() {
  return useAction(
    ({
      id,
      ...body
    }: {
      id?: string;
      shortcut: string;
      title: string;
      body: string;
      attachments: QuickReplyFull['attachments'];
      is_shared?: boolean;
    }) => (id ? api(`/api/quick-replies/${id}`, { method: 'PATCH', body }) : api('/api/quick-replies', { body })),
    () => [keys.quickReplies],
  );
}

export function useDeleteQuickReply() {
  return useAction(
    (id: string) => api(`/api/quick-replies/${id}`, { method: 'DELETE' }),
    () => [keys.quickReplies],
  );
}

/** Files uploaded while editing and then dropped (the web cleans them the same way). */
export function removeQuickReplyFiles(paths: string[]) {
  return api('/api/quick-replies/attachments', { method: 'DELETE', body: { paths } }).catch(() => undefined);
}

// ---- Business setup (admins) -----------------------------------------------------

export interface DayHours {
  day_name: string;
  opening_time: string | null;
  closing_time: string | null;
  is_closed: boolean | null;
  break_start: string | null;
  break_end: string | null;
}

export type PaymentMethodType = 'qr' | 'bank_transfer' | 'cash' | 'card_on_delivery' | 'other';

export interface PaymentMethod {
  id: string;
  name: string;
  type: PaymentMethodType;
  instructions: string | null;
  qr_image_url: string | null;
  requires_proof: boolean;
  is_active: boolean;
  sort_order: number;
}

/** PATCH /api/business/workspace (merged into the stored settings by the server); refresh the session after. */
export function usePatchWorkspace() {
  return useAction(
    (body: Record<string, unknown>) => api('/api/business/workspace', { method: 'PATCH', body }),
    () => [['dashboard']],
  );
}

export function useHours() {
  return useQuery({
    queryKey: ['business', 'hours'],
    queryFn: async () => (await api<{ hours: DayHours[] }>('/api/business/hours')).hours,
  });
}

export function useSaveHours() {
  return useAction(
    (hours: DayHours[]) => api('/api/business/hours', { method: 'PUT', body: { hours } }),
    () => [['business', 'hours']],
  );
}

export function usePaymentMethods() {
  return useQuery({
    queryKey: ['business', 'payment-methods'],
    queryFn: async () => (await api<{ methods: PaymentMethod[] }>('/api/business/payment-methods')).methods,
  });
}

const pmKeys = () => [['business', 'payment-methods']];

export function useSavePaymentMethod() {
  return useAction(
    ({ id, ...row }: Omit<PaymentMethod, 'id' | 'sort_order'> & { id?: string }) =>
      id
        ? api(`/api/business/payment-methods/${id}`, { method: 'PATCH', body: row })
        : api('/api/business/payment-methods', { body: row }),
    pmKeys,
  );
}

export function useTogglePaymentMethod() {
  return useAction(
    ({ id, is_active }: { id: string; is_active: boolean }) =>
      api(`/api/business/payment-methods/${id}`, { method: 'PATCH', body: { is_active } }),
    pmKeys,
  );
}

export function useReorderPaymentMethods() {
  return useAction((ids: string[]) => api('/api/business/payment-methods/reorder', { body: { ids } }), pmKeys);
}

export function useDeletePaymentMethod() {
  return useAction((id: string) => api(`/api/business/payment-methods/${id}`, { method: 'DELETE' }), pmKeys);
}

// ---- AI agents (web /agents and /agents/[id]) ------------------------------------

export function useAgent(id: string) {
  return useQuery({
    queryKey: ['agents', id],
    queryFn: () =>
      api<{ agent: AgentFull; channels: { id: string; name: string; type: string; display_handle: string | null }[] }>(
        `/api/agents/${id}`,
      ),
  });
}

export function useCreateAgent() {
  return useAction(
    (body: Record<string, unknown>) => api<{ agent: AgentFull }>('/api/agents', { method: 'POST', body }),
    () => [keys.agents],
  );
}

export function usePatchAgent(id: string) {
  return useAction(
    (body: Record<string, unknown>) => api<{ agent: AgentFull }>(`/api/agents/${id}`, { method: 'PATCH', body }),
    () => [keys.agents, ['agents', id]],
  );
}

export function useDeleteAgent() {
  return useAction(
    (id: string) => api(`/api/agents/${id}`, { method: 'DELETE' }),
    () => [keys.agents],
  );
}

/** Which agent answers a channel (null = none). Admin. */
export function useAssignChannelAgent() {
  return useAction(
    ({ channelId, agentId }: { channelId: string; agentId: string | null; current: string }) =>
      api(`/api/channels/${channelId}`, { method: 'PATCH', body: { ai_agent_id: agentId } }),
    (v) => [['agents', v.current], keys.directory, ['channels']],
  );
}

export interface PlaygroundReply {
  reply: string;
  handover?: boolean;
  transferTo?: { id: string; name: string } | null;
  catalogSearch?: string | null;
  draft?: Record<string, unknown>;
  messages?: PreviewMessage[];
  credits?: { cost: number; balance: number; free: boolean };
}

/** What the channel would receive (subset of the web OutboundContent). */
export interface PreviewMessage {
  type: string;
  text?: string;
  caption?: string;
  url?: string;
  mediaType?: string;
  options?: { title: string }[];
  sections?: { title?: string; options: { title: string }[] }[];
  cards?: { title?: string; body?: string; text?: string }[];
  name?: string;
  address?: string;
}

// ---- WhatsApp templates (web Ajustes › Plantillas) --------------------------------

export function useTemplateList() {
  return useQuery({
    queryKey: ['wa-templates'],
    queryFn: async () => (await api<{ templates: TemplateRow[] }>('/api/whatsapp/templates')).templates,
  });
}

export function useTemplateRow(id: string | null) {
  return useQuery({
    queryKey: ['wa-templates', id],
    enabled: !!id,
    queryFn: async () =>
      (
        await api<{ template: TemplateRow & { button_rules?: Record<string, string> } }>(
          `/api/whatsapp/templates/${id}`,
        )
      ).template,
  });
}

const TEMPLATE_KEYS = (): QueryKey[] => [['wa-templates'], ['templates']];

export interface SaveTemplateResult {
  template: TemplateRow;
  submitted: boolean;
  error?: string;
}

export function useSaveTemplate() {
  return useAction(
    ({ id, ...body }: { id: string | null; draft: TemplateDraft; submit: boolean; channel_id?: string }) =>
      api<SaveTemplateResult>(id ? `/api/whatsapp/templates/${id}` : '/api/whatsapp/templates', {
        method: id ? 'PUT' : 'POST',
        body,
      }),
    TEMPLATE_KEYS,
  );
}

export function useSubmitTemplate() {
  return useAction(
    (id: string) => api<SaveTemplateResult>(`/api/whatsapp/templates/${id}/submit`, { method: 'POST' }),
    TEMPLATE_KEYS,
  );
}

export function useDeleteTemplate() {
  return useAction((id: string) => api(`/api/whatsapp/templates/${id}`, { method: 'DELETE' }), TEMPLATE_KEYS);
}

export function useSyncTemplates() {
  return useAction(
    () =>
      api<{
        total?: number;
        inserted?: number;
        updated?: number;
        errors?: { name: string; language: string }[];
        truncated?: boolean;
      }>('/api/whatsapp/templates/sync', { method: 'POST' }),
    TEMPLATE_KEYS,
  );
}

export function useSaveButtonRules() {
  return useAction(
    ({ id, rules }: { id: string; rules: Record<string, string> }) =>
      api(`/api/whatsapp/templates/${id}/button-rules`, { method: 'PUT', body: { rules } }),
    (v) => [['wa-templates', v.id]],
  );
}
