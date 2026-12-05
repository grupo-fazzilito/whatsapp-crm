import 'server-only'
import { prisma } from '@/lib/db/prisma'
import { deleteUser } from '@/lib/auth/users'
import { setCulqiCancel } from '@/lib/billing/culqi-subscriptions'
import { sendEmail } from '@/lib/email/send'
import { removeFolder } from '@/lib/storage'
import { BUCKETS, type Bucket } from '@/lib/storage/paths'
import { Prisma } from '@/generated/prisma/client'

// «Eliminar cuenta» (Ajustes → Perfil). The request marks the account
// with delete_after = now + 2 days, ends every session and closes the
// businesses that go with it (the ones where the person is the only owner):
// members can't open them, their channels stop answering and their paid plan
// is cancelled. Signing in again only shows the date and «Cancelar
// eliminación», which puts everything back. When the 2 days are over the
// automations cron deletes it all for real (purgeDueAccounts).

export const DELETION_GRACE_MS = 2 * 86_400_000
/** Marks the channels this request paused (status 'disconnected'). */
export const DELETION_CHANNEL_DETAIL = 'account_deletion'
/** Words that confirm the request (the form shows the one of its language). */
export const CONFIRM_WORDS = ['ELIMINAR', 'DELETE']

export interface DeletionBusiness {
  id: string
  name: string
}

export interface DeletionPreview {
  /** Businesses where the person is the only owner: deleted with the account. */
  deleted: DeletionBusiness[]
  /** Businesses with another owner (or where they aren't owner): they just leave them. */
  left: DeletionBusiness[]
}

/** What the request switched off, per business it closed. */
interface RestoreData {
  workspaces: { id: string; channels: { id: string; status: string; status_detail: string | null }[]; planResumes: boolean }[]
}

/** Which businesses go with the account and which ones the person just leaves. */
export async function deletionPreview(userId: string): Promise<DeletionPreview> {
  const memberships = await prisma.workspace_members.findMany({
    where: { user_id: userId },
    select: { role: true, workspace_id: true, created_at: true, workspaces: { select: { id: true, name: true } } },
    orderBy: { created_at: 'asc' },
  })
  const owned = memberships.filter((m) => m.role === 'owner').map((m) => m.workspace_id)
  const others = owned.length
    ? await prisma.workspace_members.groupBy({
        by: ['workspace_id'],
        where: { workspace_id: { in: owned }, role: 'owner', status: 'active', user_id: { not: userId } },
        _count: { _all: true },
      })
    : []
  const shared = new Set(others.filter((o) => o._count._all > 0).map((o) => o.workspace_id))
  const out: DeletionPreview = { deleted: [], left: [] }
  for (const m of memberships) {
    if (!m.workspaces) continue
    const ws = { id: m.workspaces.id, name: m.workspaces.name }
    if (m.role === 'owner' && !shared.has(m.workspace_id)) out.deleted.push(ws)
    else out.left.push(ws)
  }
  return out
}

/** When the account will be deleted, or null when no deletion was asked. */
export async function pendingDeletion(userId: string): Promise<Date | null> {
  const row = await prisma.users.findUnique({ where: { id: userId }, select: { delete_after: true } })
  return row?.delete_after ? new Date(row.delete_after) : null
}

/**
 * Marks the account for deletion in 2 days. Closes the businesses deleted
 * with it, ends every session and emails the date. Asking again keeps the
 * first date. Who may ask (password, platform admin…) is the route's job.
 */
export async function requestAccountDeletion(userId: string, now = new Date()): Promise<{ deleteAfter: Date; preview: DeletionPreview; emailed: boolean }> {
  const preview = await deletionPreview(userId)
  const deleteAfter = new Date(now.getTime() + DELETION_GRACE_MS)
  // Claimed first: two requests at once never close the businesses twice (the second would lose what to restore).
  const claimed = await prisma.users.updateMany({ where: { id: userId, delete_after: null }, data: { delete_after: deleteAfter, deletion_requested_at: now } })
  if (!claimed.count) return { deleteAfter: (await pendingDeletion(userId)) ?? deleteAfter, preview, emailed: false }

  const restore: RestoreData = { workspaces: [] }
  for (const ws of preview.deleted) restore.workspaces.push(await closeWorkspace(ws.id, deleteAfter, now))
  await prisma.users.update({ where: { id: userId }, data: { deletion_restore: restore as unknown as Prisma.InputJsonValue } })
  // Signed out everywhere (MCP connections and API keys are refused while it is pending).
  await prisma.auth_sessions.deleteMany({ where: { user_id: userId } })

  const emailed = await sendDeletionEmail(userId, deleteAfter, preview).catch((err) => {
    console.warn('[account-deletion] email failed:', err instanceof Error ? err.message : err)
    return false
  })
  return { deleteAfter, preview, emailed }
}

/** Closes a business until it is deleted: channels paused, plan cancelled. Returns what to put back. */
async function closeWorkspace(workspaceId: string, until: Date, now: Date): Promise<RestoreData['workspaces'][number]> {
  await prisma.workspaces.update({ where: { id: workspaceId }, data: { deletion_pending_until: until } })
  const channels = await prisma.channels.findMany({
    where: { workspace_id: workspaceId, status: { not: 'disconnected' } },
    select: { id: true, status: true, status_detail: true },
  })
  if (channels.length) {
    await prisma.channels.updateMany({
      where: { workspace_id: workspaceId, id: { in: channels.map((c) => c.id) } },
      data: { status: 'disconnected', status_detail: DELETION_CHANNEL_DETAIL, updated_at: now },
    })
  }
  // The paid plan: no renewal from now on (the billing cron also skips closed businesses).
  const sub = await prisma.token_subscriptions.findUnique({ where: { workspace_id: workspaceId }, select: { cancel_at_period_end: true } })
  const planResumes = !!sub && !sub.cancel_at_period_end && (await setCulqiCancel(workspaceId, true)).ok
  return { id: workspaceId, channels: channels.map((c) => ({ id: c.id, status: c.status, status_detail: c.status_detail ?? null })), planResumes }
}

/** «Cancelar eliminación»: the account and its businesses work again as before. False when nothing was pending. */
export async function cancelAccountDeletion(userId: string, now = new Date()): Promise<boolean> {
  const row = await prisma.users.findUnique({ where: { id: userId }, select: { delete_after: true, deletion_restore: true } })
  if (!row?.delete_after) return false
  const restore = (row.deletion_restore ?? { workspaces: [] }) as unknown as RestoreData
  for (const ws of restore.workspaces ?? []) {
    await prisma.workspaces.updateMany({ where: { id: ws.id }, data: { deletion_pending_until: null } })
    // Only channels still paused by the request (not reconnected or changed since).
    for (const c of ws.channels ?? []) {
      await prisma.channels.updateMany({
        where: { id: c.id, workspace_id: ws.id, status: 'disconnected', status_detail: DELETION_CHANNEL_DETAIL },
        data: { status: c.status, status_detail: c.status_detail, updated_at: now },
      })
    }
    // The plan comes back while its month is still on (setCulqiCancel only touches active plans).
    if (ws.planResumes) await setCulqiCancel(ws.id, false)
  }
  await prisma.users.update({ where: { id: userId }, data: { delete_after: null, deletion_requested_at: null, deletion_restore: Prisma.DbNull } })
  return true
}

/** Buckets keyed by workspace id (everything but avatars, which are keyed by user id). */
const WORKSPACE_BUCKETS: readonly Bucket[] = BUCKETS.filter((b) => b !== 'avatars')

/**
 * Deletes the stored files of a business (chat attachments, payment proofs,
 * report and catalog PDFs, product photos, template media, Publicaciones…)
 * or of a person (profile photo). Never throws: a failure is logged and the
 * DB purge goes on. Deleting files that are already gone is fine.
 */
export async function deleteStoredFiles(owner: { workspaceId: string } | { userId: string }): Promise<boolean> {
  const [folder, buckets] = 'workspaceId' in owner ? [owner.workspaceId, WORKSPACE_BUCKETS] : [owner.userId, ['avatars'] as const]
  let ok = true
  for (const bucket of buckets) {
    try {
      await removeFolder(bucket, folder)
    } catch (err) {
      ok = false
      console.error(`[account-deletion] files of ${bucket}/${folder} not deleted:`, err instanceof Error ? err.message : err)
    }
  }
  return ok
}

/** Deletes an account (everything that cascades from users) and its stored files. */
export async function deleteUserAndFiles(userId: string): Promise<void> {
  await deleteStoredFiles({ userId })
  await deleteUser(userId)
}

/**
 * Deletes a business with all its data (every table cascades from
 * workspaces) and its stored files, and the account of each owner left with
 * no business (platform admins keep theirs). Used by the admin panel and by
 * the account purge. Files go first: if the DB part fails, the next try
 * deletes them again (it is idempotent) instead of leaving them behind.
 */
export async function deleteWorkspaceAndLoneOwners(workspaceId: string): Promise<void> {
  const owners = await prisma.workspace_members.findMany({ where: { workspace_id: workspaceId, role: 'owner' }, select: { user_id: true } })
  await deleteStoredFiles({ workspaceId })
  await prisma.workspaces.delete({ where: { id: workspaceId } })
  for (const { user_id } of owners) {
    const [otherWorkspaces, profile] = await Promise.all([
      prisma.workspace_members.count({ where: { user_id } }),
      prisma.profiles.findUnique({ where: { user_id }, select: { is_platform_admin: true } }),
    ])
    if (otherWorkspaces === 0 && !profile?.is_platform_admin) await deleteUserAndFiles(user_id)
  }
}

/**
 * Deletes an account for real: the businesses where it is the only owner
 * (with all their data and files), its place in the others, and the account
 * itself (profile, profile photo, sign-in methods, sessions, Marian chats,
 * notifications, push devices… everything that cascades from users).
 */
export async function purgeAccount(userId: string): Promise<{ deletedWorkspaces: number; leftWorkspaces: number }> {
  const preview = await deletionPreview(userId)
  if (preview.left.length) {
    await prisma.workspace_members.deleteMany({ where: { user_id: userId, workspace_id: { in: preview.left.map((w) => w.id) } } })
  }
  for (const ws of preview.deleted) await deleteWorkspaceAndLoneOwners(ws.id)
  await deleteStoredFiles({ userId })
  await prisma.users.deleteMany({ where: { id: userId } })
  return { deletedWorkspaces: preview.deleted.length, leftWorkspaces: preview.left.length }
}

/** Automations cron: accounts whose 2 days are over, a few per run. */
export async function purgeDueAccounts(now = new Date(), limit = 5): Promise<{ purged: number; failed: number }> {
  const due = await prisma.users.findMany({
    where: { delete_after: { lte: now } },
    select: { id: true },
    orderBy: { delete_after: 'asc' },
    take: limit,
  })
  const out = { purged: 0, failed: 0 }
  for (const { id } of due) {
    try {
      await purgeAccount(id)
      out.purged += 1
    } catch (err) {
      out.failed += 1
      console.error(`[account-deletion] purge of ${id} failed:`, err instanceof Error ? err.message : err)
    }
  }
  return out
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3001').replace(/\/+$/, '')
}

/** «28 de diciembre de 2026, 3:15 p. m.» in Lima time. */
export function formatDeletionDate(d: Date, lang: 'es' | 'en'): string {
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-PE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima' }).format(d)
}

const EMAIL = {
  es: (p: { name: string; date: string; deleted: string; left: string; url: string }) => ({
    subject: `Tu cuenta de Whasalia se eliminará el ${p.date}`,
    text: [
      `Hola${p.name ? ` ${p.name}` : ''}:`,
      '',
      `Recibimos tu pedido para eliminar tu cuenta de Whasalia. Tu cuenta y sus datos se eliminarán por completo el ${p.date} (hora de Lima). Después no se pueden recuperar.`,
      ...(p.deleted ? ['', `Con tu cuenta también se eliminarán estos negocios y todos sus datos: ${p.deleted}. Hasta esa fecha están cerrados para su equipo, sus canales no responden y su plan pagado está cancelado.`] : []),
      ...(p.left ? ['', `Saldrás de estos negocios, que siguen funcionando con sus otros propietarios: ${p.left}.`] : []),
      '',
      `¿Cambiaste de opinión? Inicia sesión en ${p.url}/login antes de esa fecha y toca «Cancelar eliminación». Tu cuenta y tus negocios vuelven a funcionar como antes.`,
      '',
      'Si tú no pediste esto, inicia sesión, cancela la eliminación y cambia tu contraseña.',
      '',
      'Equipo de Whasalia',
    ].join('\n'),
  }),
  en: (p: { name: string; date: string; deleted: string; left: string; url: string }) => ({
    subject: `Your Whasalia account will be deleted on ${p.date}`,
    text: [
      `Hi${p.name ? ` ${p.name}` : ''},`,
      '',
      `We received your request to delete your Whasalia account. Your account and its data will be deleted for good on ${p.date} (Lima time). After that they can't be recovered.`,
      ...(p.deleted ? ['', `These businesses and all their data will be deleted with your account: ${p.deleted}. Until then they are closed to their team, their channels don't reply and their paid plan is cancelled.`] : []),
      ...(p.left ? ['', `You'll leave these businesses, which keep working with their other owners: ${p.left}.`] : []),
      '',
      `Changed your mind? Sign in at ${p.url}/login before that date and tap "Cancel deletion". Your account and businesses work again as before.`,
      '',
      "If you didn't ask for this, sign in, cancel the deletion and change your password.",
      '',
      'The Whasalia team',
    ].join('\n'),
  }),
}

async function sendDeletionEmail(userId: string, deleteAfter: Date, preview: DeletionPreview): Promise<boolean> {
  const [user, profile] = await Promise.all([
    prisma.users.findUnique({ where: { id: userId }, select: { email: true, name: true } }),
    prisma.profiles.findUnique({ where: { user_id: userId }, select: { full_name: true, locale: true } }),
  ])
  if (!user?.email) return false
  const lang = profile?.locale === 'en' ? 'en' : 'es'
  const mail = EMAIL[lang]({
    name: (profile?.full_name || user.name || '').trim().split(/\s+/)[0] ?? '',
    date: formatDeletionDate(deleteAfter, lang),
    deleted: preview.deleted.map((w) => w.name).join(', '),
    left: preview.left.map((w) => w.name).join(', '),
    url: siteUrl(),
  })
  return (await sendEmail({ to: user.email, subject: mail.subject, text: mail.text })).delivered
}
