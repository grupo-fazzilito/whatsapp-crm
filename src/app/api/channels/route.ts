import crypto from 'node:crypto'
import { tiktokConnectReady, tiktokSandbox } from '@/lib/tiktok/config'
import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/workspace/context'
import { verifyPhoneNumber } from '@/lib/whatsapp/meta-api'
import { botIdFromToken, looksLikeBotToken } from '@/lib/channels/adapters/telegram'
import { getBot, newWebhookSecret, setBotWebhook, telegramWebhookUrl } from '@/lib/channels/telegram-server'
import { publicOrigin } from '@/lib/site-origin'
import { getMetaConfig, metaAppReady } from '@/lib/platform/meta'
import { CHANNEL_TYPES, type ChannelType } from '@/lib/channels/types'
import {
  PUBLIC_SELECT,
  assertAgentInWorkspace,
  bad,
  graphGet,
  skipVerify,
  str,
  subscribePage,
  subscribeWaba,
  workspaceT,
} from './_lib/shared'
import { WEBHOOK_FAILED } from '@/lib/channels/status-detail'
import { insertChannel, type NewChannel } from './_lib/create'
import { PLAN_LIMIT, accountsPlan } from '@/lib/billing/accounts'
import { newWidgetKey, parseWebchatSettings, webchatHandle } from './_lib/webchat'

/**
 * GET  /api/channels — channels of the active workspace (no secrets) plus
 *                      which connection methods this platform supports.
 * POST /api/channels — connect a channel (admin). Body depends on `type`:
 *   whatsapp  {name, purpose?, phone_number_id, waba_id?, access_token, verify_token?, app_secret?}
 *   messenger {name, purpose?, page_id, access_token, app_secret?}
 *   instagram {name, purpose?, instagram_id, page_id, access_token, app_secret?}
 * app_secret: only for businesses using THEIR OWN Meta app (manual setup) —
 * it verifies that app's webhook signatures. Stored encrypted, never returned.
 *   webchat   {name, purpose?, settings:{color,title,greeting,position,allowed_origins,prechat_fields}}
 *   tiktok    — not here: "Continue with TikTok" (/api/channels/tiktok/oauth/start)
 *   telegram  {name, purpose?, bot_token}   (token from @BotFather; Whasalia sets the bot's webhook)
 * Optional on every type: ai_agent_id.
 * `?skip_verify=1` skips provider verification outside production (tests).
 */

export async function GET() {
  const guard = await requireWorkspace('agent')
  if (!guard.ok) return guard.response
  const { db, workspace } = guard.ctx

  let data
  try {
    data = await db.channels.findMany({
      select: PUBLIC_SELECT,
      where: { workspace_id: workspace.id },
      orderBy: { created_at: 'asc' },
    })
  } catch (err) {
    return bad(err instanceof Error ? err.message : 'No se pudieron cargar los canales.', 500)
  }

  const [meta, accounts] = await Promise.all([getMetaConfig(), accountsPlan(workspace.id)])
  return NextResponse.json({
    channels: data ?? [],
    /** Free plan: 1 account per service; when the extra ones get disconnected. */
    accounts,
    features: {
      metaOAuth: metaAppReady(meta),
      /** WhatsApp Embedded Signup (Facebook Login for Business configuration set). */
      whatsappSignup: metaAppReady(meta) && !!meta.esConfigId,
      tiktok: tiktokConnectReady(),
      /** "Connect TikTok" (Accounts API OAuth: comments on the business's videos). */
      tiktokConnect: tiktokConnectReady(),
      /** Local demo data instead of TikTok (TIKTOK_SANDBOX, never in production). */
      tiktokSandbox: tiktokSandbox(),
      platformVerifyToken: !!meta.verifyToken,
    },
  })
}

export async function POST(request: Request) {
  const guard = await requireWorkspace('admin')
  if (!guard.ok) return guard.response
  const { workspace, user } = guard.ctx

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return bad('La solicitud no es válida.')

  const type = body.type as ChannelType
  if (!CHANNEL_TYPES.includes(type)) return bad(`El tipo de canal debe ser uno de: ${CHANNEL_TYPES.join(', ')}`)

  const name = str(body.name, 80)
  if (!name) return bad('Escribe un nombre para el canal.')
  const purpose = str(body.purpose, 80)

  const aiAgentId = str(body.ai_agent_id, 64)
  if (aiAgentId && !(await assertAgentInWorkspace(workspace.id, aiAgentId))) {
    return bad('Ese agente IA no es de este negocio.')
  }

  const skip = skipVerify(request)
  const appSecret = str(body.app_secret, 200)
  if (appSecret && !/^[A-Za-z0-9]{16,128}$/.test(appSecret)) return bad('El App Secret no parece válido (Meta → Configuración de la app → Básica → Clave secreta de la app).')
  const base = { workspaceId: workspace.id, userId: user.id, type, name, purpose, aiAgentId }
  let input: NewChannel
  /** Returned once so the admin can paste it into the Meta dashboard. */
  let verifyToken: string | null = null

  switch (type) {
    case 'whatsapp': {
      const phoneNumberId = str(body.phone_number_id, 64)
      const accessToken = str(body.access_token, 2000)
      const wabaId = str(body.waba_id, 64)
      if (!phoneNumberId || !accessToken) return bad('Faltan el ID del número y el token de acceso.')
      if (!/^\d+$/.test(phoneNumberId)) return bad('El ID del número debe tener solo dígitos.')

      let displayHandle: string | null = null
      let verifiedName: string | null = null
      if (!skip) {
        try {
          const info = await verifyPhoneNumber({ phoneNumberId, accessToken })
          displayHandle = info.display_phone_number ?? null
          verifiedName = info.verified_name ?? null
        } catch (err) {
          return bad(`No pudimos verificar el número con Meta: ${err instanceof Error ? err.message : 'error desconocido'}`)
        }
      }
      verifyToken = str(body.verify_token, 200) ?? `vt_${crypto.randomBytes(16).toString('hex')}`

      let statusDetail: string | null = null
      if (wabaId && !skip) {
        const subErr = await subscribeWaba(wabaId, accessToken)
        if (subErr) statusDetail = `${WEBHOOK_FAILED}${subErr}`
      }

      input = {
        ...base,
        externalId: phoneNumberId,
        displayHandle,
        statusDetail,
        settings: { waba_id: wabaId, verified_name: verifiedName },
        secrets: { access_token: accessToken, verify_token: verifyToken, app_secret: appSecret },
      }
      break
    }

    case 'messenger': {
      const pageId = str(body.page_id, 64)
      const accessToken = str(body.access_token, 2000)
      if (!pageId || !accessToken) return bad('Faltan el ID de la página y el token de acceso.')

      let pageName: string | null = null
      let statusDetail: string | null = null
      if (!skip) {
        try {
          const page = await graphGet<{ id: string; name?: string }>(`${encodeURIComponent(pageId)}?fields=id,name`, accessToken)
          pageName = page.name ?? null
        } catch (err) {
          return bad(`No pudimos verificar la página con Meta: ${err instanceof Error ? err.message : 'error desconocido'}`)
        }
        const subErr = await subscribePage(pageId, accessToken)
        if (subErr) statusDetail = `${WEBHOOK_FAILED}${subErr}`
      }
      input = {
        ...base,
        externalId: pageId,
        displayHandle: pageName,
        statusDetail,
        settings: { page_id: pageId, page_name: pageName },
        secrets: { access_token: accessToken, app_secret: appSecret },
      }
      break
    }

    case 'instagram': {
      const igId = str(body.instagram_id, 64)
      const pageId = str(body.page_id, 64)
      const accessToken = str(body.access_token, 2000)
      if (!igId || !pageId || !accessToken) return bad('Faltan el ID de Instagram, el ID de la página y el token de acceso.')

      let username: string | null = null
      let statusDetail: string | null = null
      if (!skip) {
        try {
          const ig = await graphGet<{ id: string; username?: string }>(`${encodeURIComponent(igId)}?fields=id,username`, accessToken)
          username = ig.username ?? null
        } catch (err) {
          return bad(`No pudimos verificar la cuenta de Instagram con Meta: ${err instanceof Error ? err.message : 'error desconocido'}`)
        }
        const subErr = await subscribePage(pageId, accessToken)
        if (subErr) statusDetail = `${WEBHOOK_FAILED}${subErr}`
      }
      input = {
        ...base,
        externalId: igId,
        displayHandle: username ? `@${username}` : null,
        statusDetail,
        settings: { page_id: pageId, username },
        secrets: { access_token: accessToken, app_secret: appSecret },
      }
      break
    }

    case 'webchat': {
      const parsed = parseWebchatSettings(body.settings, { title: name })
      if (!parsed.ok) return bad(parsed.error)
      input = {
        ...base,
        externalId: newWidgetKey(),
        displayHandle: webchatHandle(parsed.settings),
        settings: { ...parsed.settings },
      }
      break
    }

    case 'telegram': {
      const botToken = str(body.bot_token, 100)
      if (!botToken || !looksLikeBotToken(botToken)) return bad('El token del bot no parece válido (copia el token completo que te dio @BotFather, como 123456789:AAH…).')
      let botId = botIdFromToken(botToken)
      let username: string | null = null
      let statusDetail: string | null = null
      const webhookSecret = newWebhookSecret()
      if (!skip) {
        try {
          const bot = await getBot(botToken)
          botId = bot.id
          username = bot.username
        } catch (err) {
          return bad(`No pudimos verificar el bot con Telegram: ${err instanceof Error ? err.message : 'error desconocido'}`)
        }
        const hookErr = await setBotWebhook(botToken, telegramWebhookUrl(publicOrigin(request), botId), webhookSecret)
        if (hookErr) statusDetail = `Webhook setup failed: ${hookErr}`
      }
      input = {
        ...base,
        externalId: botId,
        displayHandle: username ? `@${username}` : null,
        status: statusDetail ? 'error' : 'connected',
        statusDetail,
        settings: { username },
        secrets: { access_token: botToken, webhook_secret: webhookSecret },
      }
      break
    }

    case 'tiktok':
      return bad('Conecta TikTok con «Continuar con TikTok».')
  }

  const result = await insertChannel(input)
  if (!result.ok) {
    return result.conflict ? bad(workspaceT(workspace)('channels.errors.conflict'), 409) : result.error === PLAN_LIMIT ? bad(PLAN_LIMIT, 402) : bad(result.error, 500)
  }
  return NextResponse.json(
    { channel: result.channel, ...(verifyToken ? { verify_token: verifyToken } : {}) },
    { status: 201 },
  )
}
