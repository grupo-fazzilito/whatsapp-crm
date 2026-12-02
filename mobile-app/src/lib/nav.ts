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
    items: [{ screen: 'orders', label: 'Pedidos', icon: 'bag-handle-outline', module: 'orders' }],
  },
  {
    title: 'Automatización',
    items: [
      { screen: 'agents', label: 'Agentes IA', icon: 'sparkles-outline' },
      { screen: 'reports', label: 'Reportes', agentLabel: 'Mi desempeño', icon: 'bar-chart-outline' },
    ],
  },
];

export const itemLabel = (i: NavItem, ctx: NavContext) => (i.agentLabel && !ctx.can('admin') ? i.agentLabel : i.label);

export function visibleItems(group: NavGroup, ctx: NavContext): NavItem[] {
  return group.items.filter(
    (i) => (!i.minRole || ctx.can(i.minRole)) && (!i.module || ctx.modules[i.module]) && (!i.when || i.when(ctx)),
  );
}
