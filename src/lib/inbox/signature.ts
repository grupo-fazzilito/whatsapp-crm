// Agent signature: replies from the inbox can start with the agent's name
// in bold ("*Ana:*" + new line), so the customer knows who answers. The
// business picks it in Settings → Teams (settings.inbox.signature); each
// agent can turn it off in the composer for their own messages. The
// adapters turn the WhatsApp-style bold into each channel's format. Pure.

export type SignatureMode = 'off' | 'first_name' | 'full_name'

export const SIGNATURE_MODES: readonly SignatureMode[] = ['off', 'first_name', 'full_name']

export function isSignatureMode(v: unknown): v is SignatureMode {
  return typeof v === 'string' && (SIGNATURE_MODES as readonly string[]).includes(v)
}

/** The name to sign with, or null (no name, or signing off). */
export function signatureName(fullName: string | null | undefined, mode: SignatureMode): string | null {
  const name = (fullName ?? '').replace(/\s+/g, ' ').trim()
  if (mode === 'off' || !name) return null
  return (mode === 'first_name' ? name.split(' ')[0] : name).slice(0, 60)
}

/** "*Ana:*\n" + text. An already signed text is left as is. */
export function signText(text: string, name: string | null): string {
  if (!name) return text
  const prefix = `*${name}:*`
  if (text.startsWith(prefix)) return text
  return `${prefix}\n${text}`
}
