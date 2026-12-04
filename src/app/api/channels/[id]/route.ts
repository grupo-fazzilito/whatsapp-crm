import { NextResponse } from 'next/server'
import { PLAN_LIMIT, planDisabled, unlimitedAccounts } from '@/lib/billing/accounts'
import { requireWorkspace } from '@/lib/workspace/context'
import { prisma } from '@/lib/db/prisma'
import { tenantDb } from '@/lib/db/tenant'
import type { Prisma } from '@/generated/prisma/client'
import { loadChannel, saveChannelSecrets } from '@/lib/channels/store'
import { verifyPhoneNumber } from '@/lib/whatsapp/meta-api'
import { isUuid } from '@/lib/workspace/constants'
import { GRAPH, PUBLIC_SELECT, assertAgentInWorkspace, bad, skipVerify, str } from '../_lib/shared'
import { businessConnectionId, looksLikeBotToken } from '@/lib/channels/adapters/telegram'
import { deleteBotWebhook, getBot, linkedBusinessChannels, newWebhookSecret, resyncBotWebhook, setBotWebhook, telegramWebhookUrl } from '@/lib/channels/telegram-server'
import { publicOrigin } from '@/lib/site-origin'
import { parseWebchatSettings, webchatHandle, type WebchatSettings } from '../_lib/webchat'
import { parseWelcomeMenu } from '../_lib/welcome-menu'
import type { WelcomeMenu } from '@/lib/ai/types'

/**
 * PATCH  /api/channels/[id] — admin. Any of:
 *   name, purpose, ai_agent_id (null = humans only), status ('connected'|'disconnected'),
 *   settings (shallow-merged; validated for webchat),
 *     settings.welcome_menu (any type; null removes it) — see _lib/welcome-menu.ts,
 *   access_token / verify_token / app_secret (rotate credentials; never returned;
 *   app_secret = own Meta app for manual setups, null removes it).
 *   resync_webhook: true — Telegram bots: set the bot's webhook again (e.g. to
 *   start receiving Telegram Business updates). Returns at once.
 * DELETE /api/channels/[id] — admin. Conversations keep their history
 *   (conversations.channel_id is set to NULL).
 */

type Params = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const wsId = guard.ctx.workspace.id
  if (!isUuid(id)) return bad('No encontrado.', 404)

  const channel = await loadChannel(wsId, id)
  if (!channel) return bad('No encontrado.', 404)

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return bad('La solicitud no es válida.')

  if (body.resync_webhook === true) {
    if (channel.type !== 'telegram' || businessConnectionId(channel.settings)) return bad('Solo los canales de bot de Telegram tienen un webhook que actualizar.')
    const err = skipVerify(request) ? null : await resyncBotWebhook(channel, telegramWebhookUrl(publicOrigin(request), channel.external_id))
    if (err) return bad(`Telegram no aceptó el webhook: ${err}`, 502)
    return NextResponse.json({ channel: stripSecrets(channel) })
  }

  const patch: Record<string, unknown> = {}

  if ('name' in body) {
    const name = str(body.name, 80)
    if (!name) return bad('El nombre del canal no puede quedar vacío.')
    patch.name = name
  }
  if ('purpose' in body) patch.purpose = str(body.purpose, 80)

  if ('ai_agent_id' in body) {
    const agentId = body.ai_agent_id === null || body.ai_agent_id === '' ? null : str(body.ai_agent_id, 64)
    if (agentId && !(await assertAgentInWorkspace(wsId, agentId))) {
      return bad('Ese agente IA no es de este negocio.')
    }
    patch.ai_agent_id = agentId
  }

  if ('status' in body) {
    if (body.status !== 'connected' && body.status !== 'disconnected') {
      return bad('El estado del canal no es válido.')
    }
    // An account the free plan disconnected comes back only with the plan.
    if (body.status === 'connected' && planDisabled(channel) && !(await unlimitedAccounts(wsId))) return bad(PLAN_LIMIT, 402)
    patch.status = body.status
    // 'paused' tells a pause by the business from a provider switching the account off.
    patch.status_detail = body.status === 'connected' ? null : 'paused'
  }

  if ('settings' in body) {
    if (!body.settings || typeof body.settings !== 'object' || Array.isArray(body.settings)) {
      return bad('Los ajustes del canal no son válidos.')
    }
    const incoming = { ...(body.settings as Record<string, unknown>) }

    // Welcome menu (any channel type): validated on its own.
    let welcomeMenu: { value: WelcomeMenu | null } | null = null
    if ('welcome_menu' in incoming) {
      const parsed = parseWelcomeMenu(incoming.welcome_menu)
      if (!parsed.ok) return bad(parsed.error)
      const refError = await checkWelcomeMenuRefs(wsId, parsed.agentIds, parsed.assigneeIds)
      if (refError) return bad(refError)
      welcomeMenu = { value: parsed.menu }
      delete incoming.welcome_menu
    }

    let next: Record<string, unknown> = { ...channel.settings }
    if (channel.type === 'webchat') {
      const hasWidgetKeys = Object.keys(incoming).length > 0
      if (hasWidgetKeys || !welcomeMenu) {
        const parsed = parseWebchatSettings(incoming, channel.settings as Partial<WebchatSettings>)
        if (!parsed.ok) return bad(parsed.error)
        next = { ...next, ...parsed.settings }
        patch.display_handle = webchatHandle(parsed.settings)
      }
    } else {
      // Provider ids (page_id, waba_id...) are set at connect time; only
      // free-form extras may change here.
      delete incoming.page_id
      next = { ...next, ...incoming }
    }
    if (welcomeMenu) {
      if (welcomeMenu.value) next.welcome_menu = welcomeMenu.value
      else delete next.welcome_menu
    }
    // Set only by the plan's limits, never from here.
    if (planDisabled(channel)) next.plan_disabled = true
    else delete next.plan_disabled
    patch.settings = next
  }

  // Credential rotation.
  const accessToken = str(body.access_token, 2000)
  const verifyToken = str(body.verify_token, 200)
  // Own Meta app (manual setup): its App Secret verifies that app's webhooks. null removes it.
  const appSecret = body.app_secret === null ? null : str(body.app_secret, 200)
  if ((appSecret || verifyToken) && (channel.type === 'webchat' || channel.type === 'tiktok' || channel.type === 'telegram')) return bad('Este tipo de canal no usa credenciales de webhook de Meta.')
  if (accessToken && channel.type === 'webchat') return bad('El chat web no usa token de acceso.')
  if (accessToken && channel.type === 'whatsapp' && !skipVerify(request)) {
    try {
      const info = await verifyPhoneNumber({ phoneNumberId: channel.external_id, accessToken })
      patch.display_handle = info.display_phone_number ?? channel.display_handle
    } catch (err) {
      return bad(`No pudimos verificar el token nuevo con Meta: ${err instanceof Error ? err.message : 'error desconocido'}`)
    }
  }
  // Telegram: a new token (revoked in @BotFather) must be the same bot; the webhook is set again.
  let webhookSecret: string | undefined
  if (accessToken && channel.type === 'telegram' && businessConnectionId(channel.settings)) {
    return bad('Este canal usa el token de su bot: cámbialo en el canal del bot.')
  }
  if (accessToken && channel.type === 'telegram') {
    if (!looksLikeBotToken(accessToken)) return bad('El token no parece válido (copia el token completo que te dio @BotFather).')
    webhookSecret = newWebhookSecret()
    if (!skipVerify(request)) {
      try {
        const bot = await getBot(accessToken)
        if (bot.id !== channel.external_id) return bad('Ese token es de otro bot. Conéctalo como un canal nuevo.')
        patch.display_handle = bot.username ? `@${bot.username}` : channel.display_handle
      } catch (err) {
        return bad(`No pudimos verificar el token nuevo con Telegram: ${err instanceof Error ? err.message : 'error desconocido'}`)
      }
      const hookErr = await setBotWebhook(accessToken, telegramWebhookUrl(publicOrigin(request), channel.external_id), webhookSecret)
      if (hookErr) return bad(`Telegram no aceptó el webhook: ${hookErr}`)
    }
  }
  if (accessToken || verifyToken || 'app_secret' in body) {
    try {
      await saveChannelSecrets(id, {
        ...(webhookSecret ? { webhook_secret: webhookSecret } : {}),
        access_token: accessToken ?? undefined,
        verify_token: verifyToken ?? undefined,
        ...('app_secret' in body ? { app_secret: appSecret } : {}),
      })
    } catch (err) {
      return bad(err instanceof Error ? err.message : 'No se pudieron guardar las credenciales.', 500)
    }
    if (accessToken && !('status' in body)) {
      patch.status = 'connected'
      patch.status_detail = null
    }
    // The bot's personal-account channels send with the same token.
    if (accessToken && channel.type === 'telegram') {
      for (const linked of await linkedBusinessChannels(channel)) await saveChannelSecrets(linked.id, { access_token: accessToken }).catch(() => null)
    }
  }

  if (Object.keys(patch).length === 0) {
    if (accessToken || verifyToken) {
      return NextResponse.json({ channel: stripSecrets(channel) })
    }
    return bad('No hay nada que actualizar.')
  }

  try {
    const data = await guard.ctx.db.channels.update({
      where: { id, workspace_id: wsId },
      data: patch as Prisma.channelsUncheckedUpdateInput,
      select: PUBLIC_SELECT,
    })
    return NextResponse.json({ channel: data })
  } catch (error) {
    return bad(error instanceof Error ? error.message : 'No se pudo actualizar el canal.', 500)
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const wsId = guard.ctx.workspace.id
  if (!isUuid(id)) return bad('No encontrado.', 404)

  const channel = await loadChannel(wsId, id)
  if (!channel) return bad('No encontrado.', 404)

  try {
    await guard.ctx.db.channels.deleteMany({ where: { id, workspace_id: wsId } })
  } catch (error) {
    return bad(error instanceof Error ? error.message : 'No se pudo eliminar el canal.', 500)
  }

  // The bot stops sending updates here (it can be connected again later);
  // its personal-account channels can't work without it.
  if (channel.type === 'telegram' && !businessConnectionId(channel.settings)) {
    if (channel.secrets.access_token) await deleteBotWebhook(channel.secrets.access_token)
    const linked = await linkedBusinessChannels(channel)
    if (linked.length) await guard.ctx.db.channels.deleteMany({ where: { id: { in: linked.map((l) => l.id) } } }).catch(() => null)
  }

  // Stop Meta from sending us this page's events when nothing else uses it.
  const pageId = channel.type === 'messenger' ? channel.external_id : (channel.settings?.page_id as string | undefined)
  const token = channel.secrets.access_token
  if ((channel.type === 'messenger' || channel.type === 'instagram') && pageId && token) {
    // Every workspace: the page subscription is shared by all of them (platform-level check).
    const others = await prisma.channels
      .findMany({ select: { id: true, type: true, external_id: true, settings: true }, where: { type: { in: ['messenger', 'instagram'] } } })
      .catch(() => null)
    const stillUsed = (others ?? []).some(
      (c) => (c.type === 'messenger' ? c.external_id : (c.settings as Record<string, unknown>)?.page_id) === pageId,
    )
    if (!stillUsed) {
      await fetch(`${GRAPH}/${encodeURIComponent(pageId)}/subscribed_apps?access_token=${encodeURIComponent(token)}`, {
        method: 'DELETE',
      }).catch(() => null)
    }
  }

  return NextResponse.json({ ok: true })
}

/** Menu targets must be agents of this workspace and active members. */
async function checkWelcomeMenuRefs(wsId: string, agentIds: string[], assigneeIds: string[]): Promise<string | null> {
  const db = tenantDb(wsId)
  if (agentIds.length) {
    if (!agentIds.every(isUuid)) return 'welcome_menu: unknown AI agent'
    const data = await db.ai_agents.findMany({ select: { id: true }, where: { workspace_id: wsId, id: { in: agentIds } } })
    if (data.length !== agentIds.length) return 'welcome_menu: an option points to an AI agent that is not in this workspace'
  }
  if (assigneeIds.length) {
    if (!assigneeIds.every(isUuid)) return 'welcome_menu: unknown team member'
    const data = await db.workspace_members.findMany({
      select: { user_id: true },
      where: { workspace_id: wsId, status: 'active', user_id: { in: assigneeIds } },
    })
    if (data.length !== assigneeIds.length) return 'welcome_menu: an option assigns a person who is not an active member'
  }
  return null
}

function stripSecrets<T extends { secrets?: unknown }>(row: T): Omit<T, 'secrets'> {
  const { secrets: _secrets, ...rest } = row
  void _secrets
  return rest
}
