import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { sectionTabs, tabLabel } from '@/lib/nav';
import { useNavContext } from '@/hooks/use-nav-context';
import { radius, useTheme } from '@/theme';

/** Tabs on top of the pages that share one menu entry (Agentes · Preguntas frecuentes · Registro de IA…). */
export function SectionTabs({ screen }: { screen: string }) {
  const { colors } = useTheme();
  const ctx = useNavContext();
  const tabs = sectionTabs(screen, ctx);
  if (!tabs.length) return null;
  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {tabs.map((t) => {
          const active = t.screen === screen;
          return (
            <Pressable
              key={t.screen}
              onPress={() => !active && router.navigate(`/${t.screen}` as Href)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[
                styles.tab,
                {
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primarySoft : 'transparent',
                },
              ]}>
              <Text variant="label" color={active ? colors.primary : colors.textMuted}>
                {tabLabel(t, ctx)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  tab: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6 },
});
