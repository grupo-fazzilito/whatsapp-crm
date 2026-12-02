import type Ionicons from '@expo/vector-icons/Ionicons';

import type { Modules } from '@/providers/session';

import type { WorkspaceRole } from './types';

/**
 * The app's hamburger menu: the same sections as the web sidebar
 * (../src/components/layout/sidebar.tsx), with the same module and role rules.
 * `screen` is the drawer screen name (file in src/app/(main)/).
 */
export interface NavItem {
  screen: string;
  label: string;
  /** Label for members below admin (e.g. «Mi desempeño»). */
  agentLabel?: string;
  /** Industry noun that replaces the label (Citas, Doctores…). */
  labelKey?: string;
  icon: keyof typeof Ionicons.glyphMap;
  minRole?: WorkspaceRole;
  module?: keyof Modules;
  /** Extra condition (e.g. real estate only). */
  when?: (ctx: NavContext) => boolean;
}

export interface NavGroup {
  title: string | null;
  items: NavItem[];
}

export interface NavContext {
  modules: Modules;
  industry: string | null;
  can: (min: WorkspaceRole) => boolean;
  /** Industry nouns of the business (preset plus its own overrides). */
  labels?: Partial<Record<string, string>>;
}

export const NAV: NavGroup[] = [
  {
    title: null,
    items: [
      { screen: 'dashboard', label: 'Inicio', icon: 'home-outline' },
      { screen: 'index', label: 'Bandeja', icon: 'chatbubbles-outline' },
      { screen: 'contacts', label: 'Contactos', icon: 'people-outline' },
      { screen: 'pipelines', label: 'Embudos', icon: 'git-branch-outline' },
      { screen: 'tasks', label: 'Tareas', icon: 'checkbox-outline' },
    ],
  },
  {
    title: 'Negocio',
    items: [
      {
        screen: 'bookings',
        label: 'Reservas',
        labelKey: 'bookingPlural',
        icon: 'calendar-outline',
        module: 'bookings',
      },
      { screen: 'catalog', label: 'Catálogo', icon: 'cube-outline', module: 'products' },
      {
        screen: 'services',
        label: 'Servicios',
        labelKey: 'servicePlural',
        icon: 'briefcase-outline',
        module: 'services',
        when: (c) => !c.modules.products,
      },
      { screen: 'orders', label: 'Pedidos', icon: 'bag-handle-outline', module: 'orders' },
      {
        screen: 'store',
        label: 'Tienda',
        icon: 'storefront-outline',
        module: 'orders',
        when: (c) => c.modules.products,
      },
      {
        screen: 'waitlist',
        label: 'Lista de espera',
        icon: 'notifications-outline',
        module: 'orders',
        when: (c) => c.modules.products,
      },
      { screen: 'staff', label: 'Personal', labelKey: 'staffPlural', icon: 'person-outline', module: 'staff' },
      { screen: 'captures', label: 'Captaciones', icon: 'home-outline', when: (c) => c.industry === 'real_estate' },
    ],
  },
  {
    title: 'Automatización',
    items: [
      { screen: 'agents', label: 'Agentes IA', icon: 'sparkles-outline' },
      { screen: 'faqs', label: 'Preguntas frecuentes', icon: 'help-circle-outline' },
      { screen: 'ai-logs', label: 'Registro de la IA', icon: 'document-text-outline' },
      { screen: 'automations', label: 'Automatizaciones', icon: 'flash-outline' },
      { screen: 'flows', label: 'Flujos', icon: 'git-network-outline' },
      { screen: 'comments', label: 'Comentarios', icon: 'chatbox-outline' },
      { screen: 'reminders', label: 'Recordatorios', icon: 'alarm-outline', module: 'bookings' },
      { screen: 'posts', label: 'Publicaciones', icon: 'megaphone-outline' },
      { screen: 'broadcasts', label: 'Difusiones', icon: 'send-outline' },
      { screen: 'channels', label: 'Canales', icon: 'radio-outline' },
      { screen: 'reports', label: 'Reportes', agentLabel: 'Mi desempeño', icon: 'bar-chart-outline' },
    ],
  },
];

export const itemLabel = (i: NavItem, ctx: NavContext) =>
  i.agentLabel && !ctx.can('admin') ? i.agentLabel : (i.labelKey && ctx.labels?.[i.labelKey]) || i.label;

export function visibleItems(group: NavGroup, ctx: NavContext): NavItem[] {
  return group.items.filter(
    (i) => (!i.minRole || ctx.can(i.minRole)) && (!i.module || ctx.modules[i.module]) && (!i.when || i.when(ctx)),
  );
}
