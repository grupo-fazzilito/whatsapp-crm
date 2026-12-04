import 'server-only'
import { AsyncLocalStorage } from 'node:async_hooks'
import type { AppUser } from '@/lib/auth/session'
import type { WorkspaceRole } from '@/lib/workspace/constants'
import type { Workspace } from '@/lib/workspace/types'
import type { SectionKey } from '@/lib/workspace/sections'
import type { InboxAccess } from '@/lib/inbox/scope'

// While an MCP tool runs, the app's own route handlers are called in-process
// "as" the person who approved the connection, in the business they chose.
// getSessionUser / getWorkspaceContext read this instead of the cookies, so
// every permission check, validation and credit charge is the panel's own.
// Only /api/mcp sets it, after verifying the token and the membership.

export interface McpActor {
  user: AppUser
  workspace: Workspace
  role: WorkspaceRole
  /** Panel sections the person may open (null = all). */
  sections: SectionKey[] | null
  /** What the person's inbox shows (the connector sees the same). */
  inbox: InboxAccess
  /** Sees customers' phone and email; without it every tool result masks them. */
  contactData: boolean
}

const store = new AsyncLocalStorage<McpActor>()

export function currentMcpActor(): McpActor | undefined {
  return store.getStore()
}

export function runAsMcpActor<T>(actor: McpActor, fn: () => Promise<T>): Promise<T> {
  return store.run(actor, fn)
}
