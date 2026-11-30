import 'server-only'
import { decrypt, encrypt } from '@/lib/whatsapp/encryption'

// Credentials of a business integration: one encrypted JSON blob.

export function sealSecrets(values: Record<string, string>): string {
  return encrypt(JSON.stringify(values))
}

export function openSecrets(sealed: string): Record<string, string> {
  try {
    const v = JSON.parse(decrypt(sealed)) as unknown
    return v && typeof v === 'object' ? (v as Record<string, string>) : {}
  } catch {
    return {}
  }
}
