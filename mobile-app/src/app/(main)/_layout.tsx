import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useSegments } from 'expo-router';
import { Drawer, DrawerContentScrollView, type DrawerContentComponentProps } from 'expo-router/drawer';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/app-header';
import { AccountSheet } from '@/components/header-actions';
import { Logo } from '@/components/logo';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { useNavContext } from '@/hooks/use-nav-context';
import { initials } from '@/lib/format';
import { INDUSTRIES } from '@/lib/industries';
import {
  homeScreen,
  itemLabel,
  menuItems,
  menuScreenFor,
  NAV,
  sectionOpen,
  type NavContext,
  type NavItem,
} from '@/lib/nav';
import { useConversations, useMe, usePendingOrders } from '@/lib/queries';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

const ROLE: Record<string, string> = { owner: 'Propietario', admin: 'Administrador', agent: 'Agente' };

export default function MainLayout() {
  const { colors } = useTheme();
  const ctx = useNavContext();
  const segments = useSegments() as string[];
  const screen = segments[1] ?? 'index';
  // A section closed for this agent (opened from a link): go to their home, as the web does.
  const item = NAV.flatMap((g) => g.items).find((i) => i.screen === screen);
  const closed = !!item && !sectionOpen(item, ctx);
  const home = homeScreen(ctx);
  useEffect(() => {
    if (closed) router.replace(home === 'index' ? '/' : (`/${home}` as '/'));
  }, [closed, home]);

  // Every screen is declared; the menu (MenuContent) shows only the visible entries.
  return (
    <Drawer
      drawerContent={(props) => <MenuContent {...props} ctx={ctx} />}
      screenOptions={{
        header: ({ options, route, navigation }) => (
          <AppHeader options={options} routeName={route.name} onMenu={navigation.toggleDrawer} />
        ),
        drawerStyle: { backgroundColor: colors.background, width: 256 },
        drawerType: 'front',
        overlayColor: 'rgba(2, 6, 23, 0.4)',
        swipeEdgeWidth: 40,
      }}>
      {NAV.flatMap((g) => g.items).map((i) => (
        <Drawer.Screen key={i.screen} name={i.screen} options={{ title: itemLabel(i, ctx) }} />
      ))}
      <Drawer.Screen name="settings" options={{ title: 'Ajustes' }} />
    </Drawer>
  );
}

/** The web sidebar as it opens on a phone (../src/components/layout/sidebar.tsx). */
function MenuContent({ state, navigation, ctx }: DrawerContentComponentProps & { ctx: NavContext }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { workspace, role, memberships, user } = useSession();
  const me = useMe();
  const inboxItem = NAV[0].items.find((i) => i.screen === 'index');
  const conversations = useConversations(!inboxItem || sectionOpen(inboxItem, ctx));
  const ordersItem = NAV.flatMap((g) => g.items).find((i) => i.screen === 'orders');
  const pendingOrders = usePendingOrders(ctx.modules.orders && (!ordersItem || sectionOpen(ordersItem, ctx))).data ?? 0;
  const unread = conversations.data?.filter((c) => (c.unread_count ?? 0) > 0).length ?? 0;
  const attention = conversations.data?.filter((c) => c.needs_human_since && c.status !== 'closed').length ?? 0;
  const current = menuScreenFor(state.routes[state.index]?.name ?? '');
  const [toolsOpen, setToolsOpen] = useState(true);
  const [account, setAccount] = useState(false);
  const name = me.data?.profile?.full_name || user?.name || user?.email || 'U';
  const industry = INDUSTRIES.find((x) => x.id === workspace?.industry)?.name;

  const [main, business, tools] = NAV.map((g) => menuItems(g, ctx));
  const toolActive = tools.some((i) => i.screen === current);
  const go = (screen: string, params?: object) => navigation.navigate(screen, params);

  const row = (i: NavItem, extra?: ReactNode) => {
    const active = current === i.screen;
    return (
      <Pressable
        key={i.screen}
        onPress={() => go(i.screen)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [
          styles.item,
          { backgroundColor: active ? colors.primarySoft : pressed ? colors.surfaceAlt : 'transparent' },
        ]}>
        <Ionicons name={i.icon} size={17} color={active ? colors.primary : colors.textMuted} />
        <Text style={[styles.itemText, { color: active ? colors.primary : colors.text }]} numberOfLines={1}>
          {itemLabel(i, ctx)}
        </Text>
        {extra}
      </Pressable>
    );
  };
  const sep = <View style={[styles.sep, { backgroundColor: colors.border }]} />;

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={[styles.logoRow, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => go(homeScreen(ctx))} accessibilityRole="button" accessibilityLabel="Whasalia">
          <Logo width={126} />
        </Pressable>
        <Pressable
          onPress={() => navigation.closeDrawer()}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Cerrar menú"
          style={styles.close}>
          <Ionicons name="close" size={22} color={colors.textMuted} />
        </Pressable>
      </View>

      <DrawerContentScrollView contentContainerStyle={styles.list} style={styles.flex}>
        <Pressable
          onPress={() => memberships.length > 1 && router.push('/select-workspace')}
          accessibilityRole="button"
          accessibilityLabel={memberships.length > 1 ? `${workspace?.name}, cambiar de negocio` : workspace?.name}
          style={[styles.switcher, { borderColor: colors.border }]}>
          <View style={[styles.wsBadge, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.wsInitials, { color: colors.primary }]}>{initials(workspace?.name)}</Text>
          </View>
          <View style={styles.flex}>
            <Text variant="label" numberOfLines={1} style={styles.medium}>
              {workspace?.name}
            </Text>
            <Text variant="caption" muted numberOfLines={1}>
              {[industry, ROLE[role ?? '']].filter(Boolean).join(' · ')}
            </Text>
          </View>
          {memberships.length > 1 ? <Ionicons name="swap-vertical" size={16} color={colors.textMuted} /> : null}
        </Pressable>

        {main.map((i) => (
          <View key={i.screen}>
            {row(
              i,
              i.screen === 'index' && unread > 0 && current !== 'index' ? (
                <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
              ) : null,
            )}
            {i.screen === 'index' && attention > 0 ? (
              <Pressable
                onPress={() => go('index', { view: 'attention', at: Date.now() })}
                accessibilityRole="button"
                style={({ pressed }) => [styles.attention, pressed && { backgroundColor: colors.warningSoft }]}>
                <Ionicons name="hand-left-outline" size={14} color={colors.warning} />
                <Text variant="caption" color={colors.warning} style={[styles.flex, styles.medium]}>
                  Atención requerida
                </Text>
                <View style={[styles.attnBadge, { backgroundColor: '#f59e0b' }]}>
                  <Text style={styles.attnText}>{attention > 99 ? '99+' : attention}</Text>
                </View>
              </Pressable>
            ) : null}
          </View>
        ))}

        {business.length ? (
          <>
            {sep}
            <Text style={[styles.groupTitle, { color: colors.textMuted }]}>NEGOCIO</Text>
            {business.map((i) =>
              row(
                i,
                i.screen === 'orders' && pendingOrders > 0 ? (
                  <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.badgeText, { color: colors.onPrimary }]}>
                      {pendingOrders > 99 ? '99+' : pendingOrders}
                    </Text>
                  </View>
                ) : null,
              ),
            )}
          </>
        ) : null}

        {tools.length ? (
          <>
            {sep}
            <Pressable
              onPress={() => setToolsOpen((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: toolsOpen || toolActive }}
              style={styles.toolsBtn}>
              <Text style={[styles.groupTitle, styles.flex, { color: colors.textMuted }]}>HERRAMIENTAS</Text>
              <Ionicons
                name={toolsOpen || toolActive ? 'chevron-down' : 'chevron-forward'}
                size={14}
                color={colors.textMuted}
              />
            </Pressable>
            {toolsOpen || toolActive ? tools.map((i) => row(i)) : null}
          </>
        ) : null}

        {sep}
        {row({ screen: 'settings', label: 'Ajustes', icon: 'settings-outline' })}
      </DrawerContentScrollView>

      <View style={[styles.footer, { borderTopColor: colors.border, paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          onPress={() => setAccount(true)}
          accessibilityRole="button"
          accessibilityLabel="Menú de la cuenta"
          style={({ pressed }) => [styles.user, pressed && { backgroundColor: colors.surfaceAlt }]}>
          <Avatar name={name} uri={me.data?.profile?.avatar_url} size={32} />
          <View style={styles.flex}>
            <Text variant="label" numberOfLines={1} style={styles.medium}>
              {name}
            </Text>
            <Text variant="caption" muted numberOfLines={1}>
              {user?.email}
            </Text>
          </View>
        </Pressable>
      </View>
      <AccountSheet
        visible={account}
        onClose={() => setAccount(false)}
        name={name}
        onHelp={() => {
          setAccount(false);
          router.push('/support');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  medium: { fontFamily: fonts.medium },
  logoRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  list: { paddingTop: 16, paddingHorizontal: 12, paddingBottom: 16 },
  switcher: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
  },
  wsBadge: { width: 32, height: 32, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  wsInitials: { fontFamily: fonts.semibold, fontSize: 12 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: radius.lg,
    marginBottom: 4,
  },
  itemText: { flex: 1, fontFamily: fonts.medium, fontSize: 14 },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
  attention: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 28,
    marginBottom: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: radius.md,
  },
  attnBadge: { borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 },
  attnText: { fontSize: 10, fontFamily: fonts.semibold, color: '#020617' },
  sep: { height: StyleSheet.hairlineWidth, marginVertical: 16 },
  groupTitle: { fontSize: 12, fontFamily: fonts.semibold, letterSpacing: 0.6, paddingHorizontal: 12, marginBottom: 8 },
  toolsBtn: { flexDirection: 'row', alignItems: 'center', paddingRight: 12 },
  badge: { minWidth: 20, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, alignItems: 'center' },
  badgeText: { fontSize: 10, fontFamily: fonts.semibold },
  footer: { padding: 12, borderTopWidth: StyleSheet.hairlineWidth },
  user: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.lg,
  },
});
