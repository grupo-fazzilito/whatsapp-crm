import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { WidgetView } from '@/components/dashboard-widgets';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { CATEGORIES, kpiIds, moveWidget, WIDGET_IDS, WIDGETS, widgetAvailable, type WidgetId } from '@/lib/dashboard';
import { useDashboard, useDashboardLayout, useSaveDashboardLayout } from '@/lib/queries';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

/** Web "/dashboard": the member's own widgets (same layout as the web), customizable. */
export default function DashboardScreen() {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const session = useSession();
  const layout = useDashboardLayout();
  const save = useSaveDashboardLayout();
  // While editing, changes stay local until "Listo" (like the web).
  const [draft, setDraft] = useState<WidgetId[] | null>(null);
  const [catalog, setCatalog] = useState(false);

  const ctx = {
    isAdmin: session.can('admin'),
    modules: { bookings: session.modules.bookings, orders: session.modules.orders },
    industry: session.workspace?.industry,
  };
  const editing = draft !== null;
  const widgets = draft ?? layout.data?.widgets ?? [];
  const kpis = useDashboard(kpiIds(widgets));
  const available = WIDGET_IDS.filter((id) => widgetAvailable(id, ctx));

  const fail = () => Alert.alert('No se pudo guardar', 'Revisa tu conexión e inténtalo de nuevo.');

  function finish() {
    if (!draft) return;
    save.mutate(draft, { onSuccess: () => setDraft(null), onError: fail });
  }

  function reset() {
    Alert.alert('Restablecer panel', 'Vuelves a los widgets que vienen por defecto.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Restablecer', onPress: () => save.mutate(null, { onSuccess: () => setDraft(null), onError: fail }) },
    ]);
  }

  if (layout.isPending) return <StateView loading />;
  if (layout.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No pudimos cargar tu panel"
        action={{ title: 'Reintentar', onPress: () => layout.refetch() }}
      />
    );

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={layout.isRefetching || kpis.isRefetching}
            onRefresh={() => {
              void qc.invalidateQueries({ queryKey: ['dashboard'] });
              void qc.invalidateQueries({ queryKey: ['billing', 'status'] });
              void qc.invalidateQueries({ queryKey: ['channels'] });
              void qc.invalidateQueries({ queryKey: ['meta-usage'] });
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }>
        <View style={styles.head}>
          <View style={styles.flex}>
            <Text variant="title">Panel</Text>
            <Text variant="caption" muted>
              {editing
                ? 'Agrega, quita y ordena los widgets. Los cambios se guardan solo para ti.'
                : 'Lo más importante de tu negocio hoy.'}
            </Text>
          </View>
          {!editing ? (
            <Button title="Personalizar" variant="secondary" onPress={() => setDraft(layout.data?.widgets ?? [])} />
          ) : null}
        </View>

        {editing ? (
          <View style={styles.toolbar}>
            <View style={styles.flex}>
              <Button title="Agregar" variant="secondary" onPress={() => setCatalog(true)} />
            </View>
            <View style={styles.flex}>
              <Button title="Restablecer" variant="ghost" onPress={reset} disabled={save.isPending} />
            </View>
            <View style={styles.flex}>
              <Button title="Listo" onPress={finish} loading={save.isPending} />
            </View>
          </View>
        ) : null}

        {widgets.length === 0 && !editing ? (
          <View style={[styles.empty, { borderColor: colors.border }]}>
            <Text muted style={styles.center}>
              No tienes widgets. Pulsa Personalizar para agregar.
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {widgets.map((id, i) => (
              <View
                key={id}
                style={[
                  WIDGETS[id].size === 'sm' ? styles.half : styles.full,
                  editing && [styles.editing, { borderColor: colors.primary }],
                ]}>
                <WidgetView id={id} kpis={kpis.data} loading={kpis.isPending} />
                {editing ? (
                  <View style={[styles.controls, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Control
                      icon="arrow-up"
                      label={`Mover antes: ${WIDGETS[id].title}`}
                      disabled={i === 0}
                      onPress={() => setDraft(moveWidget(widgets, id, -1))}
                    />
                    <Control
                      icon="arrow-down"
                      label={`Mover después: ${WIDGETS[id].title}`}
                      disabled={i === widgets.length - 1}
                      onPress={() => setDraft(moveWidget(widgets, id, 1))}
                    />
                    <Control
                      icon="close"
                      danger
                      label={`Quitar widget: ${WIDGETS[id].title}`}
                      onPress={() => setDraft(widgets.filter((x) => x !== id))}
                    />
                  </View>
                ) : null}
              </View>
            ))}
            {editing ? (
              <Pressable
                onPress={() => setCatalog(true)}
                accessibilityRole="button"
                style={[styles.half, styles.addTile, { borderColor: colors.border }]}>
                <Ionicons name="add" size={22} color={colors.textMuted} />
                <Text variant="label" muted>
                  Agregar widget
                </Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>

      <Sheet visible={catalog} onClose={() => setCatalog(false)} title="Agregar widgets">
        <Text muted style={styles.sheetIntro}>
          {available.every((id) => widgets.includes(id))
            ? 'Ya agregaste todos los widgets disponibles.'
            : 'Elige qué quieres ver en tu panel.'}
        </Text>
        {CATEGORIES.map((cat) => {
          const items = available.filter((id) => WIDGETS[id].category === cat.id);
          if (!items.length) return null;
          return (
            <View key={cat.id} style={styles.category}>
              <Text variant="caption" muted style={styles.categoryTitle}>
                {cat.label.toUpperCase()}
              </Text>
              {items.map((id) => {
                const on = widgets.includes(id);
                return (
                  <View key={id} style={[styles.catalogItem, { borderColor: colors.border }]}>
                    <View style={styles.flex}>
                      <Text variant="label">{WIDGETS[id].title}</Text>
                      <Text variant="caption" muted>
                        {WIDGETS[id].desc}
                      </Text>
                    </View>
                    {on ? (
                      <View style={styles.added}>
                        <Ionicons name="checkmark" size={16} color={colors.primary} />
                        <Text variant="caption" color={colors.primary}>
                          Agregado
                        </Text>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => setDraft([...widgets, id])}
                        accessibilityRole="button"
                        accessibilityLabel={`Agregar ${WIDGETS[id].title}`}
                        style={[styles.addBtn, { borderColor: colors.primary }]}>
                        <Ionicons name="add" size={16} color={colors.primary} />
                        <Text variant="caption" color={colors.primary} style={styles.bold}>
                          Agregar
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </View>
          );
        })}
      </Sheet>
    </View>
  );
}

function Control({
  icon,
  label,
  onPress,
  disabled,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={[styles.control, disabled && styles.disabled]}>
      <Ionicons name={icon} size={18} color={danger ? colors.danger : colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  bold: { fontFamily: fonts.semibold },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  toolbar: { flexDirection: 'row', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  half: { flexBasis: '45%', flexGrow: 1 },
  full: { flexBasis: '100%' },
  editing: { borderWidth: 2, borderStyle: 'dashed', borderRadius: radius.lg + 4, padding: 2 },
  controls: {
    position: 'absolute',
    top: 6,
    right: 6,
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 2,
  },
  control: { padding: 6 },
  disabled: { opacity: 0.35 },
  addTile: {
    minHeight: 120,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.lg, padding: 32 },
  sheetIntro: { paddingHorizontal: 12, paddingBottom: 8 },
  category: { paddingHorizontal: 8, paddingBottom: 12, gap: 8 },
  categoryTitle: { paddingHorizontal: 4 },
  catalogItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 12,
  },
  added: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
});
