import { router, type Href } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import type Ionicons from '@expo/vector-icons/Ionicons';

import { Row, Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

/** Web "Configuración del negocio" (admins): same tabs as ../src/components/layout/nav-groups.ts setupTabs. */
export default function BusinessSetupScreen() {
  const { colors } = useTheme();
  const { modules, workspace } = useSession();
  const items: { href: Href; label: string; icon: keyof typeof Ionicons.glyphMap; show: boolean }[] = [
    { href: '/config/business-profile', label: 'Perfil del negocio', icon: 'storefront-outline', show: true },
    { href: '/config/business-industry', label: 'Industria y módulos', icon: 'construct-outline', show: true },
    { href: '/config/business-hours', label: 'Horarios', icon: 'time-outline', show: true },
    { href: '/config/business-orders', label: 'Pedidos y pagos', icon: 'bag-handle-outline', show: modules.orders },
    {
      href: '/config/lead-routing',
      label: 'Reparto de leads',
      icon: 'git-branch-outline',
      show: workspace?.industry === 'real_estate',
    },
  ];
  const visible = items.filter((i) => i.show);
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.scroll}>
      <Text muted>
        Datos, horarios e industria de tu negocio. Tus agentes de IA usan esta información para responder.
      </Text>
      <Section title="Configuración">
        {visible.map((i, n) => (
          <Row
            key={i.label}
            icon={i.icon}
            label={i.label}
            onPress={() => router.push(i.href)}
            last={n === visible.length - 1}
          />
        ))}
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({ scroll: { padding: 16, gap: 16 } });
