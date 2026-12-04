import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { tenantDb } from '@/lib/db/tenant'
import { parseInboxSettings } from './assignment'
import { signatureName, type SignatureMode } from './signature'

/** The business's signature mode and this member's name to sign with (null = no signature). */
export async function signatureFor(workspaceId: string, userId: string): Promise<{ mode: SignatureMode; name: string | null }> {
  const ws = await tenantDb(workspaceId)
    .workspaces.findFirst({ where: { id: workspaceId }, select: { settings: true } })
    .catch(() => null)
  const mode = parseInboxSettings(ws?.settings).signature
  if (mode === 'off') return { mode, name: null }
  const profile = await prisma.profiles.findFirst({ where: { user_id: userId }, select: { full_name: true } }).catch(() => null)
  return { mode, name: signatureName(profile?.full_name, mode) }
}

export async function agentSignature(workspaceId: string, userId: string): Promise<string | null> {
  return (await signatureFor(workspaceId, userId)).name
}
