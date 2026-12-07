import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, ApiError } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import type { WorkspaceFull, WorkspaceRole, WorkspacesResponse } from '@/lib/types';
import { registerForPush, unregisterPush } from '@/lib/push';
import { loadWorkspaceId, saveWorkspaceId } from '@/lib/workspace-store';

/**
 * - loading: reading the stored session / business
 * - signed-out: sign-in screen
 * - choose-workspace: belongs to several businesses and none is chosen yet
 * - no-workspace: signed in but without a business (created on the web)
 * - error: the server could not be reached (retry)
 * - ready: inbox
 */
export type SessionStatus = 'loading' | 'signed-out' | 'choose-workspace' | 'no-workspace' | 'error' | 'ready';

interface SessionValue {
  status: SessionStatus;
  user: { id: string; email: string; name: string } | null;
  workspace: WorkspaceFull | null;
  role: WorkspaceRole | null;
  /** Sections the member may open (web Permisos); null = all (owners, admins, agents with «Todo»). */
  sections: string[] | null;
  /** May change this setting (web canManage): admins, or an agent given it (templates, mcp, business_setup…). */
  manages: (key: string) => boolean;
  memberships: WorkspacesResponse['memberships'];
  /** Orders module on (industry preset or settings.modules.orders), like the web sidebar. */
  ordersEnabled: boolean;
  /** Business modules (industry preset + settings.modules overrides), like the web sidebar. */
  modules: Modules;
  /** Role at least `min` (owner > admin > agent). */
  can: (min: WorkspaceRole) => boolean;
  selectWorkspace: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Re-reads the businesses (e.g. after creating one on the web). */
  refresh: () => Promise<void>;
}

interface WsState {
  userId: string | null;
  state: 'choose' | 'none' | 'error' | 'ready';
  data: WorkspacesResponse | null;
}

export type ModuleKey = 'staff' | 'services' | 'bookings' | 'products' | 'orders' | 'triage';
export type Modules = Record<ModuleKey, boolean>;

export const NO_MODULES: Modules = {
  staff: false,
  services: false,
  bookings: false,
  products: false,
  orders: false,
  triage: false,
};

// Industry presets (../src/lib/industries/presets.ts) — keep in sync.
export const PRESET_MODULES: Record<string, Partial<Modules>> = {
  clinic: { staff: true, services: true, bookings: true, triage: true },
  barbershop: { staff: true, services: true, bookings: true, products: true },
  spa_salon: { staff: true, services: true, bookings: true, products: true },
  academy: { staff: true, services: true, bookings: true, products: true },
  restaurant: { bookings: true, products: true, orders: true },
  store: { products: true, orders: true },
  real_estate: { staff: true, bookings: true, products: true },
  generic: { services: true, bookings: true, products: true },
};

export function resolveModules(ws: { industry?: string | null; settings?: unknown } | undefined | null): Modules {
  if (!ws) return NO_MODULES;
  const out: Modules = { ...NO_MODULES, ...(PRESET_MODULES[ws.industry ?? ''] ?? PRESET_MODULES.generic) };
  const overrides = (ws.settings as { modules?: Record<string, unknown> } | null | undefined)?.modules ?? {};
  for (const [k, v] of Object.entries(overrides)) if (k in out && typeof v === 'boolean') out[k as ModuleKey] = v;
  return out;
}

const RANK: Record<WorkspaceRole, number> = { agent: 0, admin: 1, owner: 2 };

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const session = authClient.useSession();
  // Businesses of `userId` (a result for another user counts as still loading).
  const [ws, setWs] = useState<WsState>({ userId: null, state: 'none', data: null });

  const userId = session.data?.user.id ?? null;

  /** Next business state for `forUser`; null when the session was dropped. */
  const fetchWorkspaces = useCallback(async (forUser: string): Promise<WsState | null> => {
    const stored = await loadWorkspaceId();
    try {
      const data = await api<WorkspacesResponse>('/api/workspaces');
      const valid = stored && data.memberships.some((m) => m.workspace.id === stored);
      if (valid || data.memberships.length === 1) {
        // The server falls back to the first business when the cookie is missing.
        if (!valid) await saveWorkspaceId(data.workspace.id);
        return { userId: forUser, state: 'ready', data };
      }
      return { userId: forUser, state: 'choose', data };
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return { userId: forUser, state: 'none', data: null };
      if (err instanceof ApiError && err.status === 401) {
        // Session expired or revoked on the server.
        await authClient.signOut().catch(() => {});
        return null;
      }
      return { userId: forUser, state: 'error', data: null };
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchWorkspaces(userId).then((next) => {
      if (!cancelled && next) setWs(next);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, fetchWorkspaces]);

  // Once signed in with a business: this phone gets push notifications.
  const readyUser = ws.state === 'ready' && ws.userId === userId ? userId : null;
  useEffect(() => {
    if (readyUser) void registerForPush();
  }, [readyUser]);

  /** Keeps the previous result on screen while reloading (no flash on switch / retry). */
  const refresh = useCallback(async () => {
    if (!userId) return;
    const next = await fetchWorkspaces(userId);
    if (next) setWs(next);
  }, [userId, fetchWorkspaces]);

  const selectWorkspace = useCallback(
    async (id: string) => {
      // Also sets ws_id on the server response (ignored: we send our own cookie).
      await api('/api/workspaces/switch', { body: { workspaceId: id } });
      await saveWorkspaceId(id);
      qc.clear();
      await refresh();
    },
    [qc, refresh],
  );

  const signOut = useCallback(async () => {
    await unregisterPush(); // needs the session, so before signing out
    await authClient.signOut().catch(() => {});
    await saveWorkspaceId(null);
    qc.clear();
  }, [qc]);

  const value = useMemo<SessionValue>(() => {
    let status: SessionStatus;
    if (session.isPending) status = 'loading';
    else if (!session.data) status = 'signed-out';
    else if (ws.userId !== session.data.user.id) status = 'loading';
    else if (ws.state === 'choose') status = 'choose-workspace';
    else if (ws.state === 'none') status = 'no-workspace';
    else if (ws.state === 'error') status = 'error';
    else status = 'ready';

    const modules = status === 'ready' ? resolveModules(ws.data?.workspace) : NO_MODULES;
    const active = ws.data ? (ws.data.memberships.find((m) => m.workspace.id === ws.data!.workspace.id) ?? null) : null;
    return {
      status,
      user: session.data
        ? { id: session.data.user.id, email: session.data.user.email, name: session.data.user.name ?? '' }
        : null,
      // Full row of the active business (currency, settings, hours exceptions…).
      workspace: status === 'ready' ? (ws.data?.workspace ?? active?.workspace ?? null) : null,
      role: status === 'ready' ? (ws.data?.role ?? null) : null,
      sections: status === 'ready' && ws.data?.role === 'agent' ? (ws.data.sections ?? null) : null,
      manages: (key: string) =>
        status === 'ready' && !!ws.data && (ws.data.role !== 'agent' || !!(ws.data.sections ?? []).includes(key)),
      memberships: ws.data?.memberships ?? [],
      ordersEnabled: status === 'ready' && modules.orders,
      modules,
      can: (min: WorkspaceRole) => status === 'ready' && !!ws.data && RANK[ws.data.role] >= RANK[min],
      selectWorkspace,
      signOut,
      refresh,
    };
  }, [session.isPending, session.data, ws, selectWorkspace, signOut, refresh]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(SessionContext);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}
