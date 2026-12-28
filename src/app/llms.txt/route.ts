import { PACK_STEP, formatUsd } from '@/lib/billing/credit-packs'
import { getPublicPricing } from '@/lib/billing/settings'
import { formatPlanCents, planCents } from '@/lib/billing/subscription-pricing'
import { INTEGRATION_PAGES } from '@/lib/marketing/integration-pages'
import { createTranslator } from '@/i18n/translate'

// /llms.txt: a plain summary of Whasalia for AI assistants and search
// engines (ChatGPT, Gemini, Perplexity, Google AI Overviews). Facts only,
// each one true in the product today; the price comes from the live settings.

export const revalidate = 3600

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com').replace(/\/+$/, '')

export async function GET() {
  const pricing = await getPublicPricing()
  const plan = pricing.subscription
  const price = `S/ ${formatPlanCents(planCents(plan))}`
  const veUsd = formatUsd(pricing.venezuela.price_cents)
  const t = createTranslator('es')
  const integrations = INTEGRATION_PAGES.map((p) => `- [${t(`mktIntPages.${p.key}.name`)}](${SITE}/es/integrations/${p.slug})`).join('\n')

  const body = `# Whasalia

> Whasalia es un CRM y bandeja compartida para WhatsApp, Instagram, Messenger, Telegram y el chat de tu web (y los comentarios de TikTok), con agentes de IA que responden, venden y agendan citas. Hecho para negocios de Perú y Venezuela: en Perú, plan mensual en soles con tarjeta (Culqi); en Venezuela, créditos prepagados en dólares que se pagan en bolívares (Mispidi). Tiene un plan gratis para siempre.

## Datos clave (verificados)

- **Para equipos de cualquier tamaño, de 1 a decenas de asesores.** Usuarios ilimitados en todos los planes, también en el gratis. No se cobra por usuario ni por asiento.
- **Trabajo en equipo:** roles (propietario, administrador, agente), secciones visibles por persona, equipos por área (ventas, soporte, cobranzas…), y alcance de bandeja por agente (ve todo, solo lo asignado o lo de su equipo).
- **Asignación automática** de conversaciones nuevas por turnos (round-robin) entre los agentes disponibles, transferencias, notas internas y menciones entre compañeros.
- **Supervisión:** reportes con tiempo de primera respuesta, SLA, conversaciones sin responder y métricas por agente y por equipo; el reporte se puede descargar en PDF.
- **Conexión de WhatsApp oficial (API de Meta, Cloud API), en minutos, de dos formas:**
  1. **Coexistencia con tu número actual:** usas el número que ya tienes en la app WhatsApp Business; durante la conexión escaneas un **código QR desde la app WhatsApp Business** del celular y el número queda en Whasalia y en la app a la vez (lo que escribes desde el celular también se ve en la bandeja; se importan contactos e historial reciente).
  2. **Número nuevo solo para la API:** registras un número sin cuenta de WhatsApp activa y lo verificas con un código por SMS o llamada.
  En ambos casos es el registro oficial de Meta (Embedded Signup) dentro de Whasalia; no usa WhatsApp Web ni apps no oficiales, así que el número no corre riesgo de bloqueo por eso. Se pueden conectar varios números.
- **Agentes de IA:** responden 24/7 con la información de tu negocio, toman pedidos, agendan citas, responden comentarios de Facebook e Instagram y pasan a una persona cuando hace falta.
- **CRM incluido:** contactos, etiquetas, campos propios, embudos de venta (negocios por etapa), tareas, origen de cada cliente (anuncio, publicación, enlace de campaña) y enlaces de campaña con QR.
- **Ventas y agenda:** catálogo y tienda online, pedidos por chat, reservas en los horarios libres del equipo con Google Calendar o Calendly.
- **Marketing:** difusiones (envíos masivos con plantillas aprobadas por Meta), seguimientos automáticos, automatizaciones y flujos sin código.
- **Para desarrolladores:** API REST, webhooks y conector MCP para Claude y ChatGPT.

## Precios

- **Plan gratis para siempre:** todo el CRM, bandeja compartida, usuarios ilimitados, reportes, automatizaciones y flujos; 1 cuenta conectada por servicio (1 WhatsApp, 1 Instagram, 1 página de Facebook…) y créditos de regalo para probar la IA.
- **Plan mensual: ${price} al mes (incluye IGV)** con ${plan.plan_tokens.toLocaleString('es-PE')} créditos para la IA cada mes, cuentas ilimitadas de cada servicio y créditos adicionales si se acaban, solo por lo que se usa, hasta el límite que elijas.
- **Venezuela: créditos prepagados a ${veUsd} cada ${PACK_STEP.toLocaleString('es-PE')} créditos**, pagados en bolívares a la tasa BCV con Mispidi (débito inmediato, Pago Móvil o cripto). No vencen y cada ${PACK_STEP.toLocaleString('es-PE')} créditos incluyen ${pricing.venezuela.plan_days} días de plan pagado (cuentas ilimitadas). Sin suscripción ni cobros automáticos.
- Se paga solo por lo automático: acciones de la IA, comentarios respondidos automáticamente, flujos y automatizaciones. Atender a mano no cuesta nada, sin importar cuántos asesores tengas.
- Meta cobra aparte los mensajes de plantilla de WhatsApp según sus tarifas oficiales; Whasalia no añade recargo.
- Detalle: ${SITE}/es/pricing

## Páginas principales

- [Inicio](${SITE}/es)
- [Funciones](${SITE}/es/features)
- [Bandeja compartida para equipos](${SITE}/es/shared-team-inbox)
- [Precios](${SITE}/es/pricing)
- [Agentes de IA](${SITE}/es/ai-automation)
- [Todos los agentes de IA](${SITE}/es/agentes-ia): qué hace cada agente de IA de Whasalia, dónde trabaja y a quién ayuda
- [Marian, la asistente del panel](${SITE}/es/agentes-ia/marian): le preguntas cómo va tu negocio y hace cambios cuando los confirmas
- [Integraciones](${SITE}/es/integrations)
- [Seguridad](${SITE}/es/security)
- [Documentación de la API](${SITE}/es/api-docs)
- [Centro de ayuda](${SITE}/es/ayuda): guías paso a paso
- [Glosario](${SITE}/es/glosario): cada término y función explicado
- [Alternativas](${SITE}/es/alternativas): Whasalia comparado con otros CRM de WhatsApp (Kommo, Wati, Leadsales y más)

## Documentación completa

- [llms-full.txt](${SITE}/llms-full.txt): todo el centro de ayuda y el glosario en texto plano, en español e inglés

## Integraciones

${integrations}

## English summary

Whasalia is a CRM and shared team inbox for WhatsApp, Instagram, Messenger, Telegram and website chat (plus TikTok comments), with AI agents that answer, sell and book appointments. Unlimited users on every plan (no per-seat pricing), roles, teams, per-agent inbox scope, round-robin assignment and per-agent metrics, so it fits teams of any size. WhatsApp connects through Meta's official API in minutes: either keep your current WhatsApp Business app number (coexistence, linked by scanning a QR code from the WhatsApp Business app) or register a new API-only number. Free-forever plan; in Peru a paid plan of ${price}/month in soles, in Venezuela prepaid credits at ${veUsd} per ${PACK_STEP.toLocaleString('en-US')} (paid in bolívares through Mispidi). English site: ${SITE}/en
`
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}
