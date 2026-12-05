import 'server-only'
import { tenantDb } from '@/lib/db/tenant'
import { defaultChannel, loadChannel } from '@/lib/channels/store'
import type { LoadedChannel } from '@/lib/channels/types'

/**
 * WhatsApp number a broadcast goes out from. A template only exists in the
 * WhatsApp Business account it was created or synced in, so without an
 * explicit `channelId` the broadcast uses the number the template belongs
 * to; templates with no number fall back to the default WhatsApp number.
 */
export async function broadcastChannel(
  workspaceId: string,
  opts: { channelId?: string | null; templateName: string; language?: string | null },
): Promise<LoadedChannel | null> {
  if (opts.channelId) return loadChannel(workspaceId, opts.channelId)
  const template = await tenantDb(workspaceId).message_templates.findFirst({
    select: { channel_id: true },
    where: { name: opts.templateName, ...(opts.language ? { language: opts.language } : {}), channel_id: { not: null } },
    orderBy: { updated_at: 'desc' },
  })
  if (template?.channel_id) {
    const channel = await loadChannel(workspaceId, template.channel_id)
    if (channel?.type === 'whatsapp') return channel
  }
  return defaultChannel(workspaceId, 'whatsapp')
}
