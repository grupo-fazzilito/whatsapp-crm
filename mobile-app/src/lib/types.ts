/** Shapes returned by the web API (summarised from ../src/app/api/*). */

export type WorkspaceRole = 'owner' | 'admin' | 'agent';

export interface WorkspaceSummary {
  id: string;
  name: string;
  industry: string | null;
  logo_url: string | null;
}

export interface WorkspacesResponse {
  workspace: WorkspaceSummary & Record<string, unknown>;
  role: WorkspaceRole;
  memberships: { role: WorkspaceRole; workspace: WorkspaceSummary }[];
}

export interface MeResponse {
  user: { id: string; email: string; user_metadata: { full_name?: string | null } };
  profile: { full_name: string | null; email: string | null; avatar_url: string | null; locale: string | null } | null;
  impersonating: boolean;
}

export type ChannelType = 'whatsapp' | 'messenger' | 'instagram' | 'tiktok' | 'telegram' | 'webchat';

export interface Contact {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  avatar_url: string | null;
}

export interface Conversation {
  id: string;
  contact_id: string;
  status: string;
  assigned_agent_id: string | null;
  last_message_text: string | null;
  last_message_at: string | null;
  unread_count: number | null;
  channel_id: string | null;
  channel_type: ChannelType | null;
  channel_name: string | null;
  needs_human_since: string | null;
  ai_paused_until: string | null;
  ai_agent_id: string | null;
  priority: string;
  last_customer_message_at: string | null;
  contact: Contact | null;
}

export type SenderType = 'customer' | 'agent' | 'bot' | 'system' | (string & {});

export interface Message {
  id: string;
  conversation_id: string;
  sender_type: SenderType;
  sender_id: string | null;
  content_type: string;
  content_text: string | null;
  media_url: string | null;
  template_name: string | null;
  status: string;
  created_at: string;
  is_internal: boolean;
  transcript: string | null;
  metadata: Record<string, unknown>;
}

export interface RealtimeChange<T = Record<string, unknown>> {
  table: string;
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: T;
  old: Partial<T>;
}
