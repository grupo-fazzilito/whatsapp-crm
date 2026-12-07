/** Shapes returned by the web API (summarised from ../src/app/api/*). */

export type WorkspaceRole = 'owner' | 'admin' | 'agent';

export interface WorkspaceSummary {
  id: string;
  name: string;
  industry: string | null;
  logo_url: string | null;
  /** Only on the active business (full row from GET /api/workspaces). */
  currency?: string | null;
  country?: string | null;
}

export interface DateException {
  date: string;
  is_closed: boolean;
  opening_time?: string | null;
  closing_time?: string | null;
  reason?: string | null;
}

/** The active business as GET /api/workspaces returns it (only the fields the app uses are typed). */
export interface WorkspaceFull extends WorkspaceSummary {
  description?: string | null;
  business_type_detail?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  google_map_link?: string | null;
  timezone?: string | null;
  locale?: string | null;
  settings?: Record<string, unknown> | null;
  date_exceptions?: DateException[] | null;
}

export interface WorkspacesResponse {
  workspace: WorkspaceFull;
  role: WorkspaceRole;
  /** Sections the member may open (web Permisos); null = all. Older servers don't send it. */
  sections?: string[] | null;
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
  company?: string | null;
  avatar_url: string | null;
  contact_tags?: { tag_id: string }[];
}

export interface Conversation {
  id: string;
  contact_id: string;
  /** open | pending | closed ("Resuelta"). */
  status: string;
  assigned_agent_id: string | null;
  team_id: string | null;
  resolved_at: string | null;
  conversation_tags: { id: string; tag_id: string }[];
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

// ---- Directory, tags, teams -------------------------------------------------

export interface Tag {
  id: string;
  name: string;
  color: string | null;
}

export interface Member {
  id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  role: string | null;
}

export interface Directory {
  channels: { id: string; type: string; name: string; display_handle: string | null; ai_agent_id: string | null }[];
  agents: { id: string; name: string; enabled: boolean }[];
  members: Member[];
}

export interface Team {
  id: string;
  name: string;
  description: string | null;
  member_ids: string[];
}

// ---- Contact panel ------------------------------------------------------------

export interface ContactRecord extends Contact {
  created_at: string | null;
}

export interface PipelineStage {
  id: string;
  name: string;
  position: number;
  pipeline_id: string;
  color: string | null;
}

export interface Deal {
  id: string;
  pipeline_id: string;
  stage_id: string;
  contact_id: string | null;
  conversation_id: string | null;
  title: string;
  value: number;
  currency: string | null;
  status: 'open' | 'won' | 'lost';
  expected_close_date: string | null;
  created_at: string;
  stage?: PipelineStage | null;
  pipeline?: { name: string } | null;
}

export interface ContactNote {
  id: string;
  contact_id: string;
  user_id: string | null;
  note_text: string;
  created_at: string;
}

export interface ContactPanel {
  deals: Deal[];
  notes: ContactNote[];
  tags: { id: string; tag_id: string; tags: Tag }[];
  identities: { id: string; channel_type: string; external_id: string; handle: string | null }[];
}

export type CustomFieldType = 'text' | 'number' | 'date' | 'select' | 'boolean';

export interface CustomField {
  id: string;
  field_name: string;
  field_type: CustomFieldType;
  field_options: string[] | null;
}

export interface CustomValues {
  fields: CustomField[];
  values: { id: string; custom_field_id: string; value: string | null }[];
}

export interface Pipelines {
  pipelines: { id: string; name: string }[];
  stages: PipelineStage[];
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'open' | 'done' | 'cancelled';
  assignee_user_id: string | null;
  contact_id: string | null;
  conversation_id: string | null;
  deal_id: string | null;
  completed_at: string | null;
  contact: { id: string; name: string | null; phone: string | null } | null;
  deal: { id: string; title: string } | null;
}

// ---- Composer extras ----------------------------------------------------------

export interface QuickReply {
  id: string;
  shortcut: string;
  title: string;
  body: string;
  attachments: { path?: string; url?: string; type: 'image' | 'video' | 'audio' | 'document'; name: string }[];
}

export interface MessageTemplate {
  id: string;
  name: string;
  category: string | null;
  language: string | null;
  header_type: string | null;
  header_content: string | null;
  body_text: string | null;
  footer_text: string | null;
  channel_id: string | null;
}

// ---- Orders -------------------------------------------------------------------

export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'shipped' | 'delivered' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'awaiting_proof' | 'proof_received' | 'paid' | 'refunded';

export interface Order {
  id: string;
  number: number;
  status: OrderStatus;
  fulfillment: 'pickup' | 'delivery' | 'dine_in';
  customer_name: string | null;
  customer_phone: string | null;
  contact_id: string | null;
  conversation_id: string | null;
  address: string | null;
  address_reference: string | null;
  notes: string | null;
  currency: string | null;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  fees_total: number;
  total: number;
  payment_status: PaymentStatus;
  payment_method_name: string | null;
  payment_proof_url: string | null;
  paid_at: string | null;
  created_at: string;
  contact: { name: string | null; phone: string | null } | null;
  channel: { type: string; name: string } | null;
  order_items: { count: number }[];
}

export interface OrderDetail extends Order {
  items: {
    id: string;
    name: string;
    variant_name: string | null;
    quantity: number;
    unit_price: number;
    total: number;
    notes: string | null;
  }[];
  events: {
    id: string;
    type: string;
    from_value: string | null;
    to_value: string | null;
    note: string | null;
    created_at: string;
  }[];
}

export interface ContactOrders {
  orders: Pick<Order, 'id' | 'number' | 'status' | 'payment_status' | 'total' | 'currency' | 'created_at'>[];
}

// ---- AI agents ----------------------------------------------------------------

export interface AiAgent {
  id: string;
  name: string;
  avatar_url: string | null;
  description: string | null;
  enabled: boolean;
  language: string | null;
}

// ---- Dashboard ----------------------------------------------------------------

type Trend = { current: number; previous: number };

/** GET /api/dashboard/widgets data; a key is missing when the member may not see that widget. */
export interface DashboardKpis {
  conversations_handled?: { total: number; ai: number; human: number; yesterday: number };
  new_leads?: Trend;
  active_conversations?: Trend;
  unanswered?: { count: number; oldestSince: string | null };
  messages_today?: { inbound: number; outbound: number; sentYesterday: number };
  /** Minutes. */
  first_response?: { thisWeekAvg: number | null; lastWeekAvg: number | null };
  ai_today?: { replies: number; conversations: number; handovers: number; tokens: number };
  open_deals?: { value: number; count: number; currency: string };
  tasks_due?: { overdue: number; today: number; open: number };
  bookings_today?: {
    today: number;
    upcoming: {
      id: string;
      date: string;
      time: string;
      customer_name: string | null;
      service: string | null;
      product: string | null;
    }[];
  };
  orders_today?: { today: number; revenue: number; pending: number; currency: string };
  hot_leads?: { hot: number; warm: number; qualifiedWeek: number };
  channel_breakdown?: { type: string; inbound: number; conversations: number }[];
}

export interface SeriesPoint {
  day: string;
  incoming: number;
  outgoing: number;
}

export interface PipelineDonut {
  stages: { id: string; name: string; color: string; dealCount: number; totalValue: number }[];
  totalValue: number;
}

export interface ResponseTime {
  /** dow 0 = Monday … 6 = Sunday; minutes. */
  buckets: { dow: number; avgMinutes: number | null; samples: number }[];
  thisWeekAvg: number | null;
  lastWeekAvg: number | null;
}

export interface BillingStatus {
  balance: number;
  reply_cost: number;
  enforce?: boolean;
  low?: boolean;
  depleted?: boolean;
  next_expiry: { at: string; credits: number; renews: boolean } | null;
}

export interface ChannelSummary {
  id: string;
  type: string;
  name: string;
  status: string;
  display_handle?: string | null;
}

export interface MetaUsage {
  freePerNumber: number;
  numbers: { channelId: string; name: string; estimate: { freeUsed: number; billableService: number } }[];
}

export interface ActivityItem {
  id: string;
  kind: string;
  text: string;
  at: string;
  href?: string;
}

// ---- Pipelines ----------------------------------------------------------------

export interface PipelineDeal extends Deal {
  assigned_to: string | null;
  notes?: string | null;
  won_at?: string | null;
  lost_at?: string | null;
  lost_reason?: string | null;
  close_note?: string | null;
  updated_at?: string | null;
  contact: { id: string; name: string | null; phone: string | null } | null;
  assignee: { id: string; full_name: string | null; email: string | null } | null;
}
