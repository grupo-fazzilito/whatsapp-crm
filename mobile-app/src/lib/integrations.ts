// Ajustes › Integraciones: modules, labels and queries, mirrored from the web
// (../src/lib/commerce/modules.ts, ../src/lib/webhooks/events.ts,
// ../src/i18n/messages/es/{commerce,integrations,gcal,calendly}.json).
import { useQuery } from '@tanstack/react-query';

import { api } from './api';
import { useAction } from './queries';

export const INTEGRATION_MODULES = [
  'google_calendar',
  'calendly',
  'woocommerce',
  'vtex',
  'prestashop',
  'odoo',
  'api_keys',
  'webhooks',
] as const;
export type IntegrationModule = (typeof INTEGRATION_MODULES)[number];
export type BusinessProvider = 'woocommerce' | 'vtex' | 'prestashop' | 'odoo';
export const PROVIDERS: BusinessProvider[] = ['woocommerce', 'vtex', 'prestashop', 'odoo'];

export const MODULE_GROUPS: { id: string; label: string; modules: IntegrationModule[] }[] = [
  { id: 'stores', label: 'Tiendas online', modules: ['woocommerce', 'vtex', 'prestashop'] },
  { id: 'erp', label: 'ERP', modules: ['odoo'] },
  { id: 'calendar', label: 'Agenda', modules: ['google_calendar', 'calendly'] },
  { id: 'developers', label: 'Desarrolladores', modules: ['api_keys', 'webhooks'] },
];

export const MODULE_NAMES: Record<IntegrationModule, string> = {
  woocommerce: 'WooCommerce',
  vtex: 'VTEX',
  prestashop: 'PrestaShop',
  odoo: 'Odoo',
  google_calendar: 'Google Calendar',
  calendly: 'Calendly',
  api_keys: 'Claves de API',
  webhooks: 'Webhooks',
};

export const MODULE_DESCS: Record<IntegrationModule, string> = {
  woocommerce:
    'Sincroniza productos, precios y stock de tu tienda WordPress, importa sus pedidos y envía allí los pedidos de Whasalia.',
  vtex: 'Para tiendas grandes en VTEX: catálogo con precio y stock, y pedidos.',
  prestashop: 'Productos, stock y pedidos de tu tienda PrestaShop.',
  odoo: 'Trae tus productos de Odoo y envía los pedidos de Whasalia como cotizaciones.',
  google_calendar: 'Sincroniza las citas con Google Calendar.',
  calendly: 'Agenda con tu cuenta de Calendly.',
  api_keys: 'Conecta tus sistemas con la API REST.',
  webhooks: 'Avisa a tus sistemas cuando pasa algo en Whasalia.',
};

/** Shown when switched on, or when in use and never switched off (same rule as the web). */
export function moduleVisible(
  m: IntegrationModule,
  enabled: Partial<Record<string, boolean>>,
  inUse: Partial<Record<string, boolean>>,
): boolean {
  if (enabled[m] === true) return true;
  if (enabled[m] === false) return false;
  return !!inUse[m];
}

export interface ProviderField {
  key: string;
  label: string;
  secret?: boolean;
  optional?: boolean;
  url?: boolean;
}

export const PROVIDER_FIELDS: Record<BusinessProvider, ProviderField[]> = {
  woocommerce: [
    { key: 'url', label: 'Dirección de la tienda', url: true },
    { key: 'consumer_key', label: 'Consumer key', secret: true },
    { key: 'consumer_secret', label: 'Consumer secret', secret: true },
  ],
  vtex: [
    { key: 'account', label: 'Nombre de la cuenta VTEX' },
    { key: 'environment', label: 'Entorno (opcional)', optional: true },
    { key: 'store_url', label: 'Dirección de la tienda (opcional)', url: true, optional: true },
    { key: 'app_key', label: 'AppKey', secret: true },
    { key: 'app_token', label: 'AppToken', secret: true },
  ],
  prestashop: [
    { key: 'url', label: 'Dirección de la tienda', url: true },
    { key: 'api_key', label: 'Clave de API', secret: true },
  ],
  odoo: [
    { key: 'url', label: 'Dirección de la tienda', url: true },
    { key: 'database', label: 'Base de datos' },
    { key: 'username', label: 'Usuario (correo)' },
    { key: 'api_key', label: 'Clave de API', secret: true },
  ],
};

export const PROVIDER_CAPS: Record<BusinessProvider, { products: boolean; orders: boolean; pushOrders?: boolean }> = {
  woocommerce: { products: true, orders: true, pushOrders: true },
  vtex: { products: true, orders: true },
  prestashop: { products: true, orders: true },
  odoo: { products: true, orders: false },
};

export const PROVIDER_HOWTO: Record<BusinessProvider, string> = {
  woocommerce:
    'En WordPress: WooCommerce → Ajustes → Avanzado → API REST → Añadir clave. Permisos: Lectura (o Lectura/Escritura si enviarás pedidos a la tienda). Copia la Consumer key y la Consumer secret. La dirección es la de tu tienda, por ejemplo https://mitienda.pe.',
  vtex: 'En el admin de VTEX: Configuración de la cuenta → Claves de aplicación → Generar clave, con un rol que pueda leer catálogo y pedidos (OMS). El nombre de la cuenta es el de https://NOMBRE.myvtex.com.',
  prestashop:
    'En PrestaShop: Parámetros avanzados → Webservice → activa el webservice y agrega una clave con permiso de ver (GET) en products, stock_availables, orders, customers y addresses. Necesita PrestaShop 1.7 o más reciente.',
  odoo: 'En Odoo: tu perfil → Seguridad de la cuenta → Nueva clave de API. El usuario es tu correo de acceso y la base de datos aparece en la dirección o en Ajustes. En Odoo Online la API externa solo está en el plan Personalizado.',
};

export const PROVIDER_ERRORS: Record<string, string> = {
  required: 'Completa «{field}».',
  invalid_url: 'La dirección no es válida (usa https://).',
  auth: 'Los datos no son correctos o no tienen permiso. Revísalos.',
  unreachable: 'No se pudo llegar a la dirección. ¿Está bien escrita?',
  not_found: 'No se encontró la API en esa dirección.',
  bad_response: 'La dirección no responde como se esperaba.',
  provider: 'El sistema respondió con un error.',
};

export const PUSH_OPTIONS = [
  { value: 'off', label: 'No, solo con el botón del pedido' },
  { value: 'on_confirm', label: 'Sí, al confirmarse o pagarse' },
  { value: 'on_create', label: 'Sí, apenas se crean' },
];

export const API_SCOPES: { value: string; label: string }[] = [
  { value: 'read', label: 'Lectura total' },
  { value: 'write', label: 'Lectura y escritura total' },
  { value: 'contacts', label: 'Contactos y etiquetas' },
  { value: 'conversations', label: 'Conversaciones y mensajes (lectura)' },
  { value: 'messages:send', label: 'Enviar mensajes' },
  { value: 'catalog', label: 'Catálogo' },
  { value: 'orders', label: 'Pedidos' },
  { value: 'bookings', label: 'Reservas / citas' },
  { value: 'crm', label: 'CRM: oportunidades, tareas, equipo' },
  { value: 'mcp', label: 'Conector MCP (Claude, ChatGPT, Cursor…)' },
];
export const EXPIRY_DAYS = [0, 30, 90, 365];

export const EVENT_LABELS: Record<string, string> = {
  'message.received': 'Mensaje recibido',
  'message.sent': 'Mensaje enviado',
  'conversation.created': 'Conversación creada',
  'conversation.assigned': 'Conversación asignada',
  'conversation.resolved': 'Conversación resuelta',
  'contact.created': 'Contacto creado',
  'contact.updated': 'Contacto actualizado',
  'order.created': 'Pedido creado',
  'order.status_changed': 'Cambio de estado del pedido',
  'order.paid': 'Pedido pagado',
  'booking.created': 'Reserva creada',
  'booking.status_changed': 'Cambio de estado de la reserva',
  'lead.qualified': 'Lead calificado (inmobiliaria)',
  'deal.stage_changed': 'Oportunidad cambió de etapa',
  ping: 'Prueba (ping)',
};
export const EVENT_GROUPS: { label: string; events: string[] }[] = [
  { label: 'Mensajes', events: ['message.received', 'message.sent'] },
  { label: 'Conversaciones', events: ['conversation.created', 'conversation.assigned', 'conversation.resolved'] },
  { label: 'Contactos', events: ['contact.created', 'contact.updated'] },
  { label: 'Pedidos', events: ['order.created', 'order.status_changed', 'order.paid'] },
  { label: 'Reservas', events: ['booking.created', 'booking.status_changed'] },
  { label: 'CRM e inmobiliaria', events: ['lead.qualified', 'deal.stage_changed'] },
];

export const WEBHOOK_ERRORS: Record<string, string> = {
  url_invalid_url: 'La URL no es válida.',
  url_https_required: 'La URL debe usar https.',
  url_credentials: 'La URL no puede incluir usuario o contraseña.',
  url_port: 'Puerto no permitido.',
  url_private_address: 'No se permiten direcciones privadas, locales o internas.',
  url_host: 'El dominio no es público.',
  events_required: 'Elige al menos un evento.',
  too_many_endpoints: 'Alcanzaste el máximo de endpoints.',
  endpoint_disabled: 'El endpoint está desactivado. Actívalo para reenviar.',
};

// ---- Shapes -------------------------------------------------------------------

export interface IntegrationView {
  provider: BusinessProvider;
  status: 'active' | 'error' | 'paused';
  config: Record<string, unknown>;
  secrets_set: string[];
  last_products_sync_at: string | null;
  last_orders_sync_at: string | null;
  last_error: string | null;
  syncing: boolean;
}

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface WebhookEndpoint {
  id: string;
  url: string;
  description: string | null;
  events: string[];
  active: boolean;
  failure_count: number;
  disabled_at: string | null;
  disabled_reason: string | null;
  last_success_at: string | null;
  last_failure_at: string | null;
}

export interface WebhookDelivery {
  id: string;
  event_type: string;
  status: 'pending' | 'delivered' | 'failed';
  attempts: number;
  next_attempt_at: string | null;
  response_status: number | null;
  error: string | null;
  created_at: string;
}

export interface GcalConnection {
  id: string;
  staff_id: string | null;
  google_email: string | null;
  status: 'active' | 'error' | 'revoked';
  last_error: string | null;
  last_synced_at: string | null;
  sync_errors: number;
}

export interface CalendlyStatus {
  configured: boolean;
  connection: {
    name: string | null;
    email: string | null;
    status: string;
    scheduling_url: string | null;
    can_book: boolean | null;
    webhook_active: boolean;
  } | null;
  event_types: {
    id: string;
    name: string;
    duration_minutes: number | null;
    active: boolean;
    service_id: string | null;
    staff_id: string | null;
  }[];
  services: { id: string; name: string }[];
  staff: { id: string; name: string }[];
}

// ---- Queries --------------------------------------------------------------------

const BUSINESS = ['integrations', 'business'];

export function useBusinessIntegrations() {
  return useQuery({
    queryKey: BUSINESS,
    queryFn: () =>
      api<{
        integrations: IntegrationView[];
        modules: Partial<Record<string, boolean>>;
        in_use: Partial<Record<string, boolean>>;
      }>('/api/integrations/business'),
  });
}

export function useToggleModule() {
  return useAction(
    (b: { module: IntegrationModule; enabled: boolean }) =>
      api('/api/integrations/business/modules', { method: 'PUT', body: b }),
    () => [BUSINESS],
  );
}

export function useSaveProvider() {
  return useAction(
    ({ provider, body }: { provider: BusinessProvider; body: Record<string, unknown> }) =>
      api(`/api/integrations/business/${provider}`, { method: 'PUT', body }),
    () => [BUSINESS],
  );
}

export function usePauseProvider() {
  return useAction(
    ({ provider, paused }: { provider: BusinessProvider; paused: boolean }) =>
      api(`/api/integrations/business/${provider}`, { method: 'PATCH', body: { paused } }),
    () => [BUSINESS],
  );
}

export function useDisconnectProvider() {
  return useAction(
    (provider: BusinessProvider) => api(`/api/integrations/business/${provider}`, { method: 'DELETE' }),
    () => [BUSINESS],
  );
}

export function useSyncProvider() {
  return useAction(
    ({ provider, what }: { provider: BusinessProvider; what: 'products' | 'orders' }) =>
      api(`/api/integrations/business/${provider}/sync`, { method: 'POST', body: { what } }),
    () => [BUSINESS],
  );
}

export function useApiKeys() {
  return useQuery({
    queryKey: ['integrations', 'api-keys'],
    queryFn: async () => (await api<{ keys: ApiKey[] }>('/api/integrations/api-keys')).keys,
  });
}

export function useCreateApiKey() {
  return useAction(
    (b: { name: string; scopes: string[]; expires_in_days?: number }) =>
      api<{ key: ApiKey; secret: string }>('/api/integrations/api-keys', { method: 'POST', body: b }),
    () => [['integrations', 'api-keys'], BUSINESS],
  );
}

export function useRevokeApiKey() {
  return useAction(
    (id: string) => api(`/api/integrations/api-keys/${id}`, { method: 'DELETE' }),
    () => [['integrations', 'api-keys'], BUSINESS],
  );
}

const HOOKS = ['integrations', 'webhooks'];

export function useWebhooks() {
  return useQuery({
    queryKey: HOOKS,
    queryFn: async () => (await api<{ endpoints: WebhookEndpoint[] }>('/api/integrations/webhooks')).endpoints,
  });
}

export function useSaveWebhook() {
  return useAction(
    ({ id, body }: { id?: string; body: Record<string, unknown> }) =>
      api<{ endpoint: WebhookEndpoint; secret?: string }>(
        id ? `/api/integrations/webhooks/${id}` : '/api/integrations/webhooks',
        { method: id ? 'PATCH' : 'POST', body },
      ),
    () => [HOOKS, BUSINESS],
  );
}

export function useDeleteWebhook() {
  return useAction(
    (id: string) => api(`/api/integrations/webhooks/${id}`, { method: 'DELETE' }),
    () => [HOOKS, BUSINESS],
  );
}

export function useWebhookDeliveries(id: string | null, status: string) {
  return useQuery({
    queryKey: [...HOOKS, id, 'deliveries', status],
    enabled: !!id,
    queryFn: async () =>
      (
        await api<{ deliveries: WebhookDelivery[] }>(
          `/api/integrations/webhooks/${id}/deliveries${status === 'all' ? '' : `?status=${status}`}`,
        )
      ).deliveries,
  });
}

export function useGcalStatus() {
  return useQuery({
    queryKey: ['integrations', 'gcal'],
    queryFn: () =>
      api<{ configured: boolean; can_manage_all: boolean; connections: GcalConnection[] }>(
        '/api/integrations/google/status',
      ),
  });
}

export function useCalendly() {
  return useQuery({
    queryKey: ['integrations', 'calendly'],
    queryFn: () => api<CalendlyStatus>('/api/integrations/calendly/status'),
  });
}
