import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { isExpoPushToken, sendExpoPush, type PushMessage } from './expo'
import { memberSees } from '@/lib/workspace/sections'
import { filterByInboxScope } from '@/lib/inbox/access'

// Push notifications to the mobile app. Two sources:
// 1. Every in-app notification (the web's bell: assigned, transferred,
//    mention, handover, order, billing…) also goes to the recipient's phones.
//    Hooked once on the Prisma client (src/lib/db/prisma.ts), so every
//    place that creates notifications is covered.
// 2. New customer messages that no AI agent answered: to the assigned person,
//    else the conversation's team, else the active members of the business.

export interface NotificationRow {
  workspace_id: string
  user_id: string
  type?: string
  title: string
  body?: string | null
  link?: string | null
  conversation_id?: string | null
}

const ANDROID_CHANNEL = 'default'

/** Data the app reads when the notification is tapped. */
function dataFor(row: { link?: string | null; conversation_id?: string | null; workspace_id: string; type?: string }) {
  const data: Record<string, string> = { workspaceId: row.workspace_id }
  if (row.conversation_id) data.conversationId = row.conversation_id
  if (row.link) data.link = row.link
  const order = row.link?.match(/[?&]order=([0-9a-f-]{36})/i)?.[1]
  if (order) data.orderId = order
  if (row.type) data.type = row.type
  return data
}

async function devicesOf(userIds: string[]) {
  const ids = [...new Set(userIds)].filter(Boolean)
  if (!ids.length) return []
  return prisma.push_devices.findMany({ where: { user_id: { in: ids } }, select: { user_id: true, token: true } })
}

async function deliver(messages: PushMessage[]) {
  const valid = messages.filter((m) => isExpoPushToken(m.to))
  if (!valid.length) return
  const dead = await sendExpoPush(valid)
  if (dead.length) await prisma.push_devices.deleteMany({ where: { token: { in: dead } } }).catch(() => {})
}

/** Source 1: mirror in-app notifications to the recipients' phones. Never throws. */
export async function pushForNotifications(rows: NotificationRow[]): Promise<void> {
  try {
    if (!rows.length) return
    const devices = await devicesOf(rows.map((r) => r.user_id))
    if (!devices.length) return
    const messages: PushMessage[] = []
    for (const r of rows) {
      for (const d of devices) {
        if (d.user_id !== r.user_id) continue
        messages.push({
          to: d.token,
          title: r.title,
          body: r.body ?? undefined,
          data: dataFor(r),
          sound: 'default',
          channelId: ANDROID_CHANNEL,
          priority: 'high',
        })
      }
    }
    await deliver(messages)
  } catch (err) {
    console.error('[push] notifications:', err instanceof Error ? err.message : err)
  }
}

// One push per conversation per minute: a customer sending five messages in a
// row should not buzz the phone five times.
const THROTTLE_MS = 60_000
const g = globalThis as unknown as { pushThrottle?: Map<string, number> }
const lastPush = (g.pushThrottle ??= new Map())

export function shouldThrottle(conversationId: string, now = Date.now()): boolean {
  const prev = lastPush.get(conversationId)
  if (prev && now - prev < THROTTLE_MS) return true
  lastPush.set(conversationId, now)
  if (lastPush.size > 5000) for (const [k, t] of lastPush) if (now - t > THROTTLE_MS) lastPush.delete(k)
  return false
}

/** Who hears about a new customer message: owner of the chat, else its team, else everyone active. */
export async function inboundRecipients(workspaceId: string, conversationId: string): Promise<string[]> {
  const conv = await prisma.conversations.findUnique({
    where: { id: conversationId },
    select: { assigned_agent_id: true, team_id: true, workspace_id: true },
  })
  if (!conv || conv.workspace_id !== workspaceId) return []
  if (conv.assigned_agent_id) return [conv.assigned_agent_id]
  const active = await prisma.workspace_members.findMany({
    where: { workspace_id: workspaceId, status: 'active' },
    select: { user_id: true, role: true, sections: true, inbox_scope: true },
  })
  // Only people whose inbox is open and shows this conversation.
  const open = active.filter((m) => memberSees(m, 'inbox'))
  const activeIds = new Set((await filterByInboxScope(workspaceId, open, conv)).map((m) => m.user_id))
  if (conv.team_id) {
    const team = await prisma.team_members.findMany({ where: { team_id: conv.team_id }, select: { user_id: true } })
    const ids = team.map((m) => m.user_id).filter((id) => activeIds.has(id))
    if (ids.length) return ids
  }
  return [...activeIds]
}

/** Source 2: a customer wrote and no AI agent answered. Never throws. */
export async function pushInboundMessage(args: {
  workspaceId: string
  conversationId: string
  contactName: string
  text: string
}): Promise<void> {
  try {
    if (shouldThrottle(args.conversationId)) return
    const users = await inboundRecipients(args.workspaceId, args.conversationId)
    const devices = await devicesOf(users)
    if (!devices.length) return
    const body = args.text.length > 180 ? `${args.text.slice(0, 177)}…` : args.text
    await deliver(
      devices.map((d) => ({
        to: d.token,
        title: args.contactName,
        body,
        data: { workspaceId: args.workspaceId, conversationId: args.conversationId, type: 'message' },
        sound: 'default' as const,
        channelId: ANDROID_CHANNEL,
        priority: 'high' as const,
      })),
    )
  } catch (err) {
    console.error('[push] inbound:', err instanceof Error ? err.message : err)
  }
}
