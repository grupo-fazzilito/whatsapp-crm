import { docsAsMarkdown } from '@/lib/marketing/docs/plain-text'

// /llms-full.txt: the full help center and glossary as plain text, so AI
// assistants can answer how Whasalia works from the official source.
// /llms.txt is the short summary that points here.

export const revalidate = 3600

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://whasalia.com').replace(/\/+$/, '')

export async function GET() {
  const body = `# Whasalia: centro de ayuda y glosario completos

> Documentación oficial de Whasalia, el CRM y bandeja compartida para WhatsApp, Instagram, Messenger, Telegram, TikTok y chat web con agentes de IA, hecho para negocios de Perú. Resumen corto: ${SITE}/llms.txt

${docsAsMarkdown('es', SITE)}

---

# Whasalia: full help center and glossary (English)

${docsAsMarkdown('en', SITE)}
`
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}
