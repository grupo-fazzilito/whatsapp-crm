'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy, Loader2, Mail, ShieldCheck, Trash2, UserCheck, UserPlus, UserX } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { useI18n } from '@/i18n/client';
import type { WorkspaceRole } from '@/lib/workspace/constants';
import type { WorkspaceInvitation, WorkspaceMember } from '@/lib/workspace/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { SectionKey } from '@/lib/workspace/sections';
import { INBOX_SCOPES, type InboxScope } from '@/lib/inbox/scope';
import { SectionPicker, initialSections, sectionsPayload } from './section-picker';

const selectClass =
  'h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60';

export function TeamManager() {
  const { can, role: myRole, modules } = useWorkspace();
  const { t, locale } = useI18n();
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'agent' | 'admin'>('agent');
  const [inviting, setInviting] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteSections, setInviteSections] = useState<Set<SectionKey>>(new Set());
  const [inviteContactData, setInviteContactData] = useState(true);
  const [inviteInboxScope, setInviteInboxScope] = useState<InboxScope>('all');
  // Permissions dialog of an existing agent.
  const [editing, setEditing] = useState<WorkspaceMember | null>(null);
  const [editSections, setEditSections] = useState<Set<SectionKey>>(new Set());
  const [editInboxScope, setEditInboxScope] = useState<InboxScope>('all');
  const [editContactData, setEditContactData] = useState(true);
  const [savingAccess, setSavingAccess] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);

  const isAdmin = can('admin');
  const isOwner = can('owner');

  const load = useCallback(async () => {
    const [m, i] = await Promise.all([
      fetch('/api/workspaces/members').then((r) => r.json()),
      isAdmin ? fetch('/api/workspaces/invitations').then((r) => r.json()) : Promise.resolve({ invitations: [] }),
    ]);
    setMembers(m.members ?? []);
    setMe(m.me?.user_id ?? null);
    setInvitations(i.invitations ?? []);
    setLoading(false);
  }, [isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  const openInvite = () => {
    setEmail('');
    setInviteRole('agent');
    setInviteSections(initialSections(null, modules));
    setInviteInboxScope('all');
    setInviteOpen(true);
  };

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inviteRole === 'agent' && inviteSections.size === 0) {
      toast.error(t('team.chooseOne'));
      return;
    }
    setInviting(true);
    setShareLink(null);
    try {
      const res = await fetch('/api/workspaces/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          role: inviteRole,
          sections: inviteRole === 'agent' ? sectionsPayload(inviteSections, modules) : null,
          inbox_scope: inviteRole === 'agent' && inviteSections.has('inbox') ? inviteInboxScope : 'all',
          can_see_contact_data: inviteRole === 'agent' ? inviteContactData : true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(t('team.inviteSent', { email }));
      if (data.link) setShareLink(data.link);
      setEmail('');
      setInviteOpen(false);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setInviting(false);
    }
  };

  const updateMember = async (memberId: string, patch: { role?: WorkspaceRole; status?: string }) => {
    const res = await fetch('/api/workspaces/members', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId, ...patch }),
    });
    const data = await res.json();
    if (!res.ok) toast.error(data.error ?? t('common.error'));
    load();
    return res.ok;
  };

  // Deactivated members keep their history but lose access to this business.
  const setActive = async (m: WorkspaceMember, active: boolean) => {
    const name = m.profile?.full_name || m.profile?.email || '';
    if (!active && !window.confirm(t('team.confirmDeactivate', { name }))) return;
    if (await updateMember(m.id, { status: active ? 'active' : 'disabled' })) {
      toast.success(t(active ? 'team.reactivated' : 'team.deactivated', { name }));
    }
  };

  const openAccess = (m: WorkspaceMember) => {
    setEditSections(initialSections(m.sections, modules));
    setEditInboxScope(m.inbox_scope ?? 'all');
    setEditContactData(m.can_see_contact_data !== false);
    setEditing(m);
  };

  const saveAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (editSections.size === 0) {
      toast.error(t('team.chooseOne'));
      return;
    }
    setSavingAccess(true);
    try {
      const res = await fetch('/api/workspaces/members', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: editing.id, sections: sectionsPayload(editSections, modules), inbox_scope: editInboxScope, can_see_contact_data: editContactData }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(t('team.saved'));
      setEditing(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSavingAccess(false);
    }
  };

  const accessLabel = (sections: SectionKey[] | null | undefined, inboxScope?: InboxScope, contactData?: boolean) =>
    (sections ? t('team.seesSome', { count: sections.length }) : t('team.seesAll')) +
    (inboxScope && inboxScope !== 'all' ? ` · ${t(`team.inboxScope.short.${inboxScope}`)}` : '') +
    (contactData === false ? ` · ${t('team.contactData.short')}` : '');

  const removeMember = async (m: WorkspaceMember) => {
    const name = m.profile?.full_name || m.profile?.email || '';
    if (!window.confirm(t('team.confirmRemove', { name }))) return;
    const res = await fetch(`/api/workspaces/members?id=${m.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? t('common.error'));
      return;
    }
    if (m.user_id === me) {
      window.location.href = '/dashboard';
      return;
    }
    load();
  };

  const revoke = async (id: string) => {
    await fetch(`/api/workspaces/invitations?id=${id}`, { method: 'DELETE' });
    load();
  };

  // Which roles the current user may assign to someone else.
  const assignable: WorkspaceRole[] = isOwner ? ['owner', 'admin', 'agent'] : ['agent'];

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('team.title')}</CardTitle>
          <CardDescription>{t('team.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isAdmin && (
            <Button type="button" onClick={openInvite}>
              <UserPlus className="size-4" />
              {t('team.invite')}
            </Button>
          )}

          {shareLink && (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
              <p className="mb-2 text-foreground">{t('team.inviteLink')}</p>
              <div className="flex gap-2">
                <Input readOnly value={shareLink} className="font-mono text-xs" />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(shareLink);
                    toast.success(t('common.copied'));
                  }}
                >
                  <Copy className="size-4" />
                  {t('common.copy')}
                </Button>
              </div>
            </div>
          )}

          <ul className="divide-y divide-border rounded-md border border-border">
            {members.map((m) => {
              const isMe = m.user_id === me;
              const canEdit = isAdmin && !isMe && (isOwner || m.role === 'agent');
              const name = m.profile?.full_name || m.profile?.email || '—';
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-3 p-3">
                  <Avatar className="size-9">
                    {m.profile?.avatar_url ? <AvatarImage src={m.profile.avatar_url} alt={name} /> : null}
                    <AvatarFallback className="bg-primary/10 text-sm text-primary">
                      {name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {name} {isMe && <span className="text-muted-foreground">({t('team.you')})</span>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {m.profile?.email}
                      {m.status === 'disabled' && ` · ${t('team.disabled')}`}
                      {m.role === 'agent' && ` · ${accessLabel(m.sections, m.inbox_scope, m.can_see_contact_data)}`}
                    </p>
                  </div>
                  {canEdit ? (
                    <select
                      aria-label={t('common.role')}
                      className={selectClass}
                      value={m.role}
                      onChange={(e) => updateMember(m.id, { role: e.target.value as WorkspaceRole })}
                    >
                      {(assignable.includes(m.role) ? assignable : [m.role, ...assignable]).map((r) => (
                        <option key={r} value={r}>
                          {t(`roles.${r}`)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                      {t(`roles.${m.role}`)}
                    </span>
                  )}
                  {canEdit && m.role === 'agent' && (
                    <Button variant="outline" size="sm" onClick={() => openAccess(m)}>
                      <ShieldCheck className="size-4" />
                      {t('team.permissions')}
                    </Button>
                  )}
                  {canEdit &&
                    (m.status === 'disabled' ? (
                      <Button variant="outline" size="sm" onClick={() => setActive(m, true)}>
                        <UserCheck className="size-4" />
                        {t('team.reactivate')}
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => setActive(m, false)}>
                        <UserX className="size-4" />
                        {t('team.deactivate')}
                      </Button>
                    ))}
                  {(canEdit || (isMe && myRole !== 'owner')) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={isMe ? t('team.leave') : t('common.remove')}
                      onClick={() => removeMember(m)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {isAdmin && invitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('team.pending')}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border rounded-md border border-border">
              {invitations.map((inv) => (
                <li key={inv.id} className="flex items-center gap-3 p-3">
                  <Mail className="size-4 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-foreground">{inv.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {t(`roles.${inv.role}`)}
                      {inv.role === 'agent' && ` · ${accessLabel(inv.sections, inv.inbox_scope, inv.can_see_contact_data)}`} ·{' '}
                      {t('team.expires', { date: new Date(inv.expires_at).toLocaleDateString(locale) })}
                    </p>
                  </div>
                  <Button variant="ghost" size="icon" aria-label={t('common.delete')} onClick={() => revoke(inv.id)}>
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-2xl">
          <form onSubmit={invite} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{t('team.inviteTitle')}</DialogTitle>
              <DialogDescription>{t('team.inviteDescription')}</DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <div className="grid gap-1.5">
                <Label htmlFor="invite-email">{t('team.inviteEmail')}</Label>
                <Input id="invite-email" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="invite-role">{t('common.role')}</Label>
                <select
                  id="invite-role"
                  className={selectClass}
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'agent' | 'admin')}
                >
                  <option value="agent">{t('roles.agent')}</option>
                  {isOwner && <option value="admin">{t('roles.admin')}</option>}
                </select>
              </div>
            </div>
            <div className="grid gap-2">
              <p className="text-sm font-medium text-foreground">{t('team.access')}</p>
              {inviteRole === 'agent' ? (
                <>
                  <SectionPicker value={inviteSections} onChange={setInviteSections} />
                  {inviteSections.has('inbox') && <InboxScopeSelect id="invite-inbox-scope" value={inviteInboxScope} onChange={setInviteInboxScope} />}
                  <ContactDataSwitch id="invite-contact-data" checked={inviteContactData} onChange={setInviteContactData} />
                </>
              ) : (
                <p className="text-sm text-muted-foreground">{t('team.accessAdmin')}</p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={inviting}>
                {inviting ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
                {t('team.invite')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-2xl">
          <form onSubmit={saveAccess} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>
                {t('team.permissionsTitle', { name: editing?.profile?.full_name || editing?.profile?.email || '' })}
              </DialogTitle>
              <DialogDescription>{t('team.access')}</DialogDescription>
            </DialogHeader>
            <SectionPicker value={editSections} onChange={setEditSections} />
            {editSections.has('inbox') && <InboxScopeSelect id="inbox-scope" value={editInboxScope} onChange={setEditInboxScope} />}
            <ContactDataSwitch id="edit-contact-data" checked={editContactData} onChange={setEditContactData} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={savingAccess}>
                {savingAccess && <Loader2 className="size-4 animate-spin" />}
                {t('common.save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** "Ver teléfono y correo de los clientes" (agents; admins always see them). */
/** What the agent's inbox shows: every chat, only theirs, or their groups'. */
function InboxScopeSelect({ id, value, onChange }: { id: string; value: InboxScope; onChange: (v: InboxScope) => void }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{t('team.inboxScope.label')}</Label>
      <select id={id} className={selectClass} value={value} onChange={(e) => onChange(e.target.value as InboxScope)}>
        {INBOX_SCOPES.map((s) => (
          <option key={s} value={s}>
            {t(`team.inboxScope.${s}`)}
          </option>
        ))}
      </select>
      <p className="text-xs text-muted-foreground">{t('team.inboxScope.hint')}</p>
    </div>
  );
}

function ContactDataSwitch({ id, checked, onChange }: { id: string; checked: boolean; onChange: (v: boolean) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
      <div>
        <Label htmlFor={id}>{t('team.contactData.label')}</Label>
        <p className="mt-1 text-xs text-muted-foreground">{t('team.contactData.hint')}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
    </div>
  );
}
