import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Drawer, DrawerContentScrollView, type DrawerContentComponentProps } from 'expo-router/drawer';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { itemLabel, menuItems, menuScreenFor, NAV, sectionOpen, type NavContext } from '@/lib/nav';
import { useNavContext } from '@/hooks/use-nav-context';
import { useConversations, usePendingOrders } from '@/lib/queries';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

const ROLE: Record<string, string> = { owner: 'Dueño', admin: 'Administrador', agent: 'Agente' };

export default function MainLayout() {
  const { colors } = useTheme();
  const ctx = useNavContext();
  // Every screen is declared; the menu (MenuContent) shows only the visible entries.

  return (
    <Drawer
      drawerContent={(props) => <MenuContent {...props} ctx={ctx} />}
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.bold, fontSize: 19 },
        headerTitleAlign: 'left',
        drawerStyle: { backgroundColor: colors.surface, width: 300 },
        drawerType: 'front',
        swipeEdgeWidth: 40,
      }}>
      {NAV.flatMap((g) => g.items).map((i) => (
        <Drawer.Screen
          key={i.screen}
          name={i.screen}
          options={{
            title: itemLabel(i, ctx),
            drawerItemStyle: { display: 'none' },
          }}
        />
      ))}
      <Drawer.Screen name="settings" options={{ title: 'Ajustes' }} />
    </Drawer>
  );
}

function MenuContent({ state, navigation, ctx }: DrawerContentComponentProps & { ctx: NavContext }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { workspace, role, memberships, user } = useSession();
  const inboxItem = NAV[0].items.find((i) => i.screen === 'index');
  const conversations = useConversations(!inboxItem || sectionOpen(inboxItem, ctx));
  const ordersItem = NAV.flatMap((g) => g.items).find((i) => i.screen === 'orders');
  const pendingOrders = usePendingOrders(ctx.modules.orders && (!ordersItem || sectionOpen(ordersItem, ctx))).data ?? 0;
  const unread = conversations.data?.filter((c) => (c.unread_count ?? 0) > 0).length ?? 0;
  const attention = conversations.data?.filter((c) => c.needs_human_since && c.status !== 'closed').length ?? 0;
  const current = menuScreenFor(state.routes[state.index]?.name ?? '');

  const badge = (screen: string) => (screen === 'index' ? unread : screen === 'orders' ? pendingOrders : 0);

  return (
    <View style={[styles.flex, { backgroundColor: colors.surface }]}>
      <Pressable
        onPress={() => memberships.length > 1 && router.push('/select-workspace')}
        accessibilityRole="button"
        accessibilityLabel={memberships.length > 1 ? `${workspace?.name}, cambiar de negocio` : workspace?.name}
        style={[styles.business, { paddingTop: insets.top + 12, borderBottomColor: colors.border }]}>
        <Avatar name={workspace?.name ?? 'W'} uri={workspace?.logo_url} size={42} />
        <View style={styles.flex}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {workspace?.name}
          </Text>
          <Text variant="caption" muted>
            {ROLE[role ?? ''] ?? ''}
            {memberships.length > 1 ? ' · Cambiar negocio' : ''}
          </Text>
        </View>
        {memberships.length > 1 ? <Ionicons name="swap-vertical" size={18} color={colors.textMuted} /> : null}
      </Pressable>

      <DrawerContentScrollView contentContainerStyle={styles.list} style={styles.flex}>
        {NAV.map((g, gi) => {
          const items = menuItems(g, ctx);
          if (!items.length) return null;
          return (
            <View key={g.title ?? gi} style={styles.group}>
              {g.title ? (
                <Text variant="caption" muted style={styles.groupTitle}>
                  {g.title.toUpperCase()}
                </Text>
              ) : null}
              {items.map((i) => {
                const active = current === i.screen;
                const n = badge(i.screen);
                return (
                  <Pressable
                    key={i.screen}
                    onPress={() => navigation.navigate(i.screen)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.item,
                      { backgroundColor: active ? colors.primarySoft : pressed ? colors.surfaceAlt : 'transparent' },
                    ]}>
                    <Ionicons name={i.icon} size={20} color={active ? colors.primary : colors.textMuted} />
                    <Text
                      variant="label"
                      color={active ? colors.primary : colors.text}
                      style={[styles.flex, styles.itemText]}>
                      {itemLabel(i, ctx)}
                    </Text>
                    {i.screen === 'index' && attention > 0 ? (
                      <View style={[styles.badge, { backgroundColor: colors.warning }]}>
                        <Text variant="caption" color="#fff">
                          {attention}
                        </Text>
                      </View>
                    ) : null}
                    {n > 0 ? (
                      <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                        <Text variant="caption" color={colors.onPrimary}>
                          {n > 99 ? '99+' : n}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </DrawerContentScrollView>

      <Pressable
        onPress={() => navigation.navigate('settings')}
        accessibilityRole="button"
        style={[styles.footer, { borderTopColor: colors.border, paddingBottom: insets.bottom + 10 }]}>
        <Avatar name={user?.name || user?.email || '?'} size={34} />
        <View style={styles.flex}>
          <Text variant="label" numberOfLines={1}>
            {user?.name || user?.email}
          </Text>
          <Text variant="caption" muted>
            Ajustes
          </Text>
        </View>
        <Ionicons
          name="settings-outline"
          size={20}
          color={current === 'settings' ? colors.primary : colors.textMuted}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  business: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  list: { paddingTop: 8, paddingHorizontal: 8 },
  group: { marginBottom: 10 },
  groupTitle: { paddingHorizontal: 12, paddingVertical: 6 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: radius.lg,
  },
  itemText: { fontFamily: fonts.medium, fontSize: 15 },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
