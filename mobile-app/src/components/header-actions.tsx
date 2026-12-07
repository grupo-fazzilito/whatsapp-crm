import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { listTime } from '@/lib/format';
import {
  notificationHref,
  useMarkNotificationsRead,
  useNotifications,
  type AppNotification,
} from '@/lib/notifications';
import { useAction, useMe } from '@/lib/queries';
import { setThemeMode } from '@/lib/theme-mode';
import { useSession } from '@/providers/session';
import { radius, useTheme } from '@/theme';

/**
 * Right side of the web's top bar (../src/components/layout/header.tsx), in
 * the same order: help, notifications, light / dark, account. `compact` (a
 * screen with its own actions) keeps the bell and the account; help and the
 * mode are then inside the account menu, as the web does with the language.
 */
export function HeaderActions({ compact }: { compact?: boolean }) {
  const { colors, dark } = useTheme();
  const [open, setOpen] = useState<null | 'help' | 'bell' | 'account'>(null);
  const me = useMe();
  const { user } = useSession();
  const unread = useNotifications().data?.unread ?? 0;
  const name = me.data?.profile?.full_name || user?.name || user?.email || 'U';
  const close = () => setOpen(null);

  return (
    <View style={styles.row}>
      {!compact ? <IconBtn icon="help-circle-outline" label="Ayuda" onPress={() => setOpen('help')} /> : null}
      <IconBtn icon="notifications-outline" label="Notificaciones" onPress={() => setOpen('bell')}>
        {unread > 0 ? (
          <View style={[styles.dot, { borderColor: colors.background }]}>
            <Text style={styles.dotText}>{unread > 99 ? '99+' : unread}</Text>
          </View>
        ) : null}
      </IconBtn>
      {!compact ? (
        <IconBtn
          icon={dark ? 'sunny-outline' : 'moon-outline'}
          label={dark ? 'Modo claro' : 'Modo oscuro'}
          onPress={() => setThemeMode(dark ? 'light' : 'dark')}
        />
      ) : null}
      <Pressable
        onPress={() => setOpen('account')}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Menú de la cuenta">
        <Avatar name={name} uri={me.data?.profile?.avatar_url} size={32} />
      </Pressable>

      <HelpSheet visible={open === 'help'} onClose={close} />
      <BellSheet visible={open === 'bell'} onClose={close} />
      <AccountSheet visible={open === 'account'} onClose={close} name={name} onHelp={() => setOpen('help')} />
    </View>
  );
}

function IconBtn({
  icon,
  label,
  onPress,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.btn,
        { borderColor: colors.border, backgroundColor: pressed ? colors.surfaceAlt : colors.surface },
      ]}>
      <Ionicons name={icon} size={18} color={colors.textMuted} />
      {children}
    </Pressable>
  );
}

/** Web "?" menu: create a ticket, live chat with the Whasalia team, my tickets. */
function HelpSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const icon = (n: keyof typeof Ionicons.glyphMap) => <Ionicons name={n} size={20} color={colors.textMuted} />;

  async function chat() {
    onClose();
    const cfg = await api<{ whatsapp: string | null }>('/api/support/config').catch(() => null);
    if (cfg?.whatsapp) void Linking.openURL(`https://wa.me/${cfg.whatsapp}`);
    else router.push('/support');
  }

  return (
    <Sheet visible={visible} onClose={onClose} title="Ayuda">
      <SheetOption
        label="Crear ticket"
        icon={icon('ticket-outline')}
        onPress={() => {
          onClose();
          router.push('/support');
        }}
      />
      <SheetOption label="Chat en línea" icon={icon('chatbubble-ellipses-outline')} onPress={() => void chat()} />
      <SheetOption
        label="Mis tickets"
        icon={icon('help-buoy-outline')}
        onPress={() => {
          onClose();
          router.push('/support');
        }}
      />
    </Sheet>
  );
}

/** Web bell: newest first, tap opens it and marks it read, "mark all as read". */
function BellSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const list = useNotifications();
  const mark = useMarkNotificationsRead();
  const items = list.data?.notifications ?? [];

  function openOne(n: AppNotification) {
    if (!n.read_at) mark.mutate({ ids: [n.id] });
    const href = notificationHref(n.link, n.conversation_id);
    if (href) {
      onClose();
      router.push(href);
    }
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Notificaciones"
      footer={
        (list.data?.unread ?? 0) > 0 ? (
          <Pressable onPress={() => mark.mutate({ all: true })} accessibilityRole="button" style={styles.markAll}>
            <Text variant="label" color={colors.primary}>
              Marcar todas como leídas
            </Text>
          </Pressable>
        ) : null
      }>
      {list.isPending ? (
        <StateView loading />
      ) : !items.length ? (
        <StateView icon="notifications-off-outline" title="No tienes notificaciones" />
      ) : (
        items.map((n) => (
          <Pressable
            key={n.id}
            onPress={() => openOne(n)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.notif,
              { backgroundColor: pressed ? colors.surfaceAlt : n.read_at ? 'transparent' : colors.primarySoft },
            ]}>
            <View style={styles.flex}>
              <Text variant="bodyStrong" numberOfLines={2}>
                {n.title}
              </Text>
              {n.body ? (
                <Text variant="label" muted numberOfLines={3}>
                  {n.body}
                </Text>
              ) : null}
              <Text variant="caption" muted>
                {listTime(n.created_at)}
              </Text>
            </View>
            {!n.read_at ? <View style={[styles.unread, { backgroundColor: colors.primary }]} /> : null}
          </Pressable>
        ))
      )}
    </Sheet>
  );
}

/** Web account menu: name and email, available switch, profile, settings, sign out. */
export function AccountSheet({
  visible,
  onClose,
  name,
  onHelp,
}: {
  visible: boolean;
  onClose: () => void;
  name: string;
  onHelp: () => void;
}) {
  const { colors, dark } = useTheme();
  const { user, signOut } = useSession();
  const availability = useQuery({
    queryKey: ['availability'],
    queryFn: () => api<{ available: boolean }>('/api/teams/availability'),
    enabled: visible,
  });
  const setAvailable = useAction(
    (available: boolean) => api('/api/teams/availability', { method: 'PATCH', body: { available } }),
    () => [['availability']],
  );
  const available = setAvailable.isPending ? !!setAvailable.variables : availability.data?.available !== false;
  const icon = (n: keyof typeof Ionicons.glyphMap) => <Ionicons name={n} size={20} color={colors.textMuted} />;
  const go = (href: '/config/profile' | '/settings') => {
    onClose();
    router.push(href);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={name}>
      <Text variant="label" muted style={styles.email}>
        {user?.email}
      </Text>
      <View style={[styles.switchRow, { borderColor: colors.border }]}>
        {icon('radio-button-on-outline')}
        <View style={styles.flex}>
          <Text>Disponible</Text>
          <Text variant="caption" muted>
            Recibes conversaciones nuevas de tus grupos.
          </Text>
        </View>
        <Switch
          value={available}
          onValueChange={(v) =>
            setAvailable.mutate(v, { onError: () => Alert.alert('No se pudo cambiar tu disponibilidad') })
          }
          trackColor={{ true: colors.primary }}
        />
      </View>
      <SheetOption label="Perfil" icon={icon('person-outline')} onPress={() => go('/config/profile')} />
      <SheetOption label="Ajustes" icon={icon('settings-outline')} onPress={() => go('/settings')} />
      <SheetOption
        label={dark ? 'Modo claro' : 'Modo oscuro'}
        icon={icon(dark ? 'sunny-outline' : 'moon-outline')}
        onPress={() => setThemeMode(dark ? 'light' : 'dark')}
      />
      <SheetOption label="Ayuda" icon={icon('help-circle-outline')} onPress={onHelp} />
      <SheetOption
        label="Cerrar sesión"
        danger
        icon={<Ionicons name="log-out-outline" size={20} color={colors.danger} />}
        onPress={() =>
          Alert.alert('Cerrar sesión', '¿Quieres cerrar sesión en este dispositivo?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Cerrar sesión', style: 'destructive', onPress: signOut },
          ])
        }
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btn: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotText: { color: '#fff', fontSize: 10, lineHeight: 12, fontWeight: '700' },
  markAll: { alignItems: 'center', paddingVertical: 8 },
  notif: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.lg, marginBottom: 4 },
  unread: { width: 8, height: 8, borderRadius: 4 },
  email: { paddingHorizontal: 10, marginBottom: 8 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    marginBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
