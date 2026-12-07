import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { Segmented } from '@/components/ui/segmented';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import {
  useInvitations,
  useInvite,
  useMembers,
  useRemoveMember,
  useRevokeInvitation,
  useUpdateMember,
  type InboxScope,
  type TeamMember,
} from '@/lib/settings-queries';
import type { WorkspaceRole } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

export const ROLE_LABELS: Record<WorkspaceRole, string> = { owner: 'Propietario', admin: 'Administrador', agent: 'Agente' };
/** Alcance de la Bandeja (same choices as the web's Permisos). */
const SCOPES: { value: InboxScope; label: string; short: string; description: string }[] = [
  { value: 'all', label: 'Todas las conversaciones', short: 'Todas', description: 'Ve todos los chats del negocio.' },
  {
    value: 'assigned',
    label: 'Solo las asignadas a él/ella',
    short: 'Asignadas',
    description: 'Solo los chats que tiene asignados.',
  },
  {
    value: 'teams',
    label: 'Las de sus grupos',
    short: 'Sus grupos',
    description: 'Los chats de sus grupos y los asignados a él/ella.',
  },
];
const SCOPE_HINT = 'También aplica a contadores, búsqueda y notificaciones. Los administradores siempre ven todas.';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const fail = (err: unknown) =>
  Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión.');

/** Web Ajustes › Miembros: who is in the business, invitations and roles (same rules as the web). */
export default function MembersScreen() {
  const { colors } = useTheme();
  const { can, role: myRole, workspace } = useSession();
  const isAdmin = can('admin');
  const isOwner = can('owner');
  const members = useMembers();
  const invitations = useInvitations(isAdmin);
  const invite = useInvite();
  const revoke = useRevokeInvitation();
  const update = useUpdateMember();
  const remove = useRemoveMember();
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'agent' | 'admin'>('agent');
  const [inviteScope, setInviteScope] = useState<InboxScope>('all');
  const [editing, setEditing] = useState<TeamMember | null>(null);

  if (members.isPending) return <StateView loading />;
  if (members.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No pudimos cargar el equipo"
        action={{ title: 'Reintentar', onPress: () => members.refetch() }}
      />
    );

  // The route returns { user_id, role }; older servers sent the id alone.
  const me = typeof members.data.me === 'string' ? members.data.me : members.data.me.user_id;
  // Owners can give any role; admins only manage agents.
  const assignable: WorkspaceRole[] = isOwner ? ['owner', 'admin', 'agent'] : ['agent'];
  const nameOf = (m: TeamMember) => m.profile?.full_name || m.profile?.email || '—';

  function sendInvite() {
    const value = email.trim().toLowerCase();
    if (!EMAIL_RE.test(value)) return Alert.alert('Correo no válido', 'Revisa el correo de la persona.');
    invite.mutate(
      { email: value, role: inviteRole, inbox_scope: inviteRole === 'agent' ? inviteScope : 'all' },
      {
        onSuccess: (res) => {
          setEmail('');
          setInviteScope('all');
          if (res.link) {
            Alert.alert('Invitación creada', 'No se pudo enviar el correo. Comparte este enlace con la persona.', [
              { text: 'Cerrar', style: 'cancel' },
              {
                text: 'Compartir enlace',
                onPress: () => void Share.share({ message: `Te invito a ${workspace?.name} en Whasalia: ${res.link}` }),
              },
            ]);
          } else Alert.alert('Invitación enviada', `Le enviamos un correo a ${value}.`);
        },
        onError: (err) =>
          Alert.alert(
            'No se pudo invitar',
            err instanceof ApiError && err.message === 'Already a member'
              ? 'Esa persona ya es parte del negocio.'
              : err instanceof ApiError && err.message === 'Only owners can invite admins'
                ? 'Solo el dueño puede invitar administradores.'
                : err instanceof ApiError
                  ? err.message
                  : 'Revisa tu conexión.',
          ),
      },
    );
  }

  function confirmRemove(m: TeamMember) {
    const self = m.user_id === me;
    Alert.alert(
      self ? 'Salir del negocio' : 'Quitar del negocio',
      self ? `Dejarás de tener acceso a ${workspace?.name}.` : `¿Quitar a ${nameOf(m)} del negocio?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: self ? 'Salir' : 'Quitar',
          style: 'destructive',
          onPress: () => remove.mutate(m.id, { onSuccess: () => setEditing(null), onError: fail }),
        },
      ],
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={members.isRefetching}
          onRefresh={() => {
            void members.refetch();
            void invitations.refetch();
          }}
          tintColor={colors.primary}
        />
      }>
      <Text muted>
        Invita a tu equipo para atender conversaciones juntos. Los agentes atienden chats; los administradores además
        configuran el negocio.
      </Text>

      {isAdmin ? (
        <Section title="Invitar">
          <View style={styles.form}>
            <TextField
              label="Correo de la persona"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="nombre@correo.com"
            />
            {isOwner ? (
              <Segmented
                value={inviteRole}
                onChange={setInviteRole}
                options={[
                  { value: 'agent', label: 'Agente' },
                  { value: 'admin', label: 'Administrador' },
                ]}
              />
            ) : null}
            {inviteRole === 'agent' ? (
              <View style={styles.scope}>
                <Text variant="label" muted>
                  Qué conversaciones ve en la Bandeja
                </Text>
                <Segmented
                  value={inviteScope}
                  onChange={setInviteScope}
                  options={SCOPES.map((s) => ({ value: s.value, label: s.short }))}
                />
                <Text variant="caption" muted>
                  {SCOPE_HINT}
                </Text>
              </View>
            ) : null}
            <Button title="Invitar" onPress={sendInvite} disabled={!email.trim()} loading={invite.isPending} />
          </View>
        </Section>
      ) : null}

      <Section title={`Miembros del equipo · ${members.data.members.length}`}>
        {members.data.members.map((m, i, all) => {
          const self = m.user_id === me;
          const canEdit = isAdmin && !self && (isOwner || m.role === 'agent');
          const canRemove = canEdit || (self && myRole !== 'owner');
          return (
            <Pressable
              key={m.id}
              disabled={!canEdit && !canRemove}
              onPress={() => (canEdit ? setEditing(m) : confirmRemove(m))}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.member,
                i < all.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
                pressed && { backgroundColor: colors.surfaceAlt },
              ]}>
              <Avatar name={nameOf(m)} uri={m.profile?.avatar_url} size={40} />
              <View style={styles.flex}>
                <Text variant="label" numberOfLines={1}>
                  {nameOf(m)}
                  {self ? ' (tú)' : ''}
                </Text>
                <Text variant="caption" muted numberOfLines={1}>
                  {m.profile?.email}
                  {m.status === 'disabled' ? ' · Desactivado' : ''}
                  {m.role === 'agent' && m.inbox_scope && m.inbox_scope !== 'all'
                    ? ` · Bandeja: ${SCOPES.find((s) => s.value === m.inbox_scope)?.short.toLowerCase()}`
                    : ''}
                </Text>
              </View>
              <Text variant="caption" color={m.role === 'agent' ? colors.textMuted : colors.primary}>
                {ROLE_LABELS[m.role]}
              </Text>
              {canEdit ? (
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              ) : canRemove ? (
                <Ionicons name="exit-outline" size={18} color={colors.danger} />
              ) : null}
            </Pressable>
          );
        })}
      </Section>

      {isAdmin && invitations.data?.length ? (
        <Section title="Invitaciones pendientes">
          {invitations.data.map((inv, i, all) => (
            <View
              key={inv.id}
              style={[
                styles.member,
                i < all.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
              ]}>
              <Ionicons name="mail-outline" size={22} color={colors.textMuted} />
              <View style={styles.flex}>
                <Text variant="label" numberOfLines={1}>
                  {inv.email}
                </Text>
                <Text variant="caption" muted>
                  {ROLE_LABELS[inv.role]}
                  {inv.role === 'agent' && inv.inbox_scope && inv.inbox_scope !== 'all'
                    ? ` · Bandeja: ${SCOPES.find((s) => s.value === inv.inbox_scope)?.short.toLowerCase()}`
                    : ''}{' '}
                  · Vence {new Date(inv.expires_at).toLocaleDateString('es-PE')}
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  Alert.alert('Anular invitación', `¿Anular la invitación a ${inv.email}?`, [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Anular', style: 'destructive', onPress: () => revoke.mutate(inv.id, { onError: fail }) },
                  ])
                }
                accessibilityRole="button"
                accessibilityLabel={`Anular invitación a ${inv.email}`}
                hitSlop={10}>
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
              </Pressable>
            </View>
          ))}
        </Section>
      ) : null}

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing ? nameOf(editing) : ''}>
        {editing ? (
          <>
            <Text variant="label" muted style={styles.sheetLabel}>
              Rol
            </Text>
            {(assignable.includes(editing.role) ? assignable : [editing.role, ...assignable]).map((r) => (
              <SheetOption
                key={r}
                label={ROLE_LABELS[r]}
                description={
                  r === 'owner'
                    ? 'Control total, incluida la facturación.'
                    : r === 'admin'
                      ? 'Configura el negocio y gestiona al equipo.'
                      : 'Atiende conversaciones, contactos y pedidos.'
                }
                selected={editing.role === r}
                onPress={() =>
                  r !== editing.role &&
                  update.mutate({ memberId: editing.id, role: r }, { onSuccess: () => setEditing(null), onError: fail })
                }
              />
            ))}
            {editing.role === 'agent' && (!editing.sections || editing.sections.includes('inbox')) ? (
              <>
                <Text variant="label" muted style={styles.sheetLabel}>
                  Qué conversaciones ve en la Bandeja
                </Text>
                {SCOPES.map((s) => (
                  <SheetOption
                    key={s.value}
                    label={s.label}
                    description={s.description}
                    selected={(editing.inbox_scope ?? 'all') === s.value}
                    onPress={() =>
                      s.value !== (editing.inbox_scope ?? 'all') &&
                      update.mutate(
                        { memberId: editing.id, inbox_scope: s.value },
                        { onSuccess: () => setEditing(null), onError: fail },
                      )
                    }
                  />
                ))}
                <Text variant="caption" muted style={styles.sheetHint}>
                  {SCOPE_HINT}
                </Text>
              </>
            ) : null}
            <Text variant="label" muted style={styles.sheetLabel}>
              Acciones
            </Text>
            <SheetOption label="Quitar del negocio" danger onPress={() => confirmRemove(editing)} />
          </>
        ) : null}
      </Sheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 20, paddingBottom: 48 },
  form: { gap: 12, padding: 14 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  sheetLabel: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4 },
  sheetHint: { paddingHorizontal: 12, paddingBottom: 4 },
  scope: { gap: 6 },
});
