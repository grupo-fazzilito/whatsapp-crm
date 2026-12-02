import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Fab } from '@/components/ui/fab';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { ApiError } from '@/lib/api';
import { useDeleteTemplate, useSubmitTemplate, useSyncTemplates, useTemplateList } from '@/lib/settings-queries';
import {
  authenticationText,
  fillVariables,
  titleFromName,
  type TemplateRow,
  type TemplateStatus,
} from '@/lib/template-model';
import { CATEGORY_LABELS, reportSubmit, STATUS_LABELS, statusColor } from '@/lib/template-ui';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

type Filter = 'all' | TemplateStatus;
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'Approved', label: 'Aprobadas' },
  { value: 'Pending', label: 'En revisión' },
  { value: 'Rejected', label: 'Rechazadas' },
  { value: 'Draft', label: 'Borradores' },
];

/** Web Ajustes › Plantillas: WhatsApp templates, sync with Meta, submit for review (admins write). */
export default function TemplatesScreen() {
  const { colors } = useTheme();
  const isAdmin = useSession().can('admin');
  const list = useTemplateList();
  const sync = useSyncTemplates();
  const submit = useSubmitTemplate();
  const remove = useDeleteTemplate();
  const [filter, setFilter] = useState<Filter>('all');

  if (list.isPending) return <StateView loading />;
  if (list.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No se pudieron cargar las plantillas"
        action={{ title: 'Reintentar', onPress: () => list.refetch() }}
      />
    );

  const rows = (list.data ?? []).filter((t) => filter === 'all' || t.status === filter);

  function runSync() {
    sync.mutate(undefined, {
      onSuccess: (d) => {
        const errs = d.errors ?? [];
        Alert.alert(
          'Sincronizado',
          [
            `${d.total ?? 0} plantillas sincronizadas (${d.inserted ?? 0} nuevas, ${d.updated ?? 0} actualizadas).`,
            errs.length
              ? `No se pudieron sincronizar: ${errs
                  .slice(0, 3)
                  .map((e) => `${e.name} (${e.language})`)
                  .join(', ')}${errs.length > 3 ? ` +${errs.length - 3}` : ''}`
              : '',
            d.truncated
              ? 'Meta tiene más plantillas de las que pudimos traer. Escríbenos a soporte si falta alguna.'
              : '',
          ]
            .filter(Boolean)
            .join('\n\n'),
        );
      },
      onError: (e) =>
        Alert.alert('No se pudo sincronizar con Meta', e instanceof ApiError ? e.message : 'Revisa tu conexión.'),
    });
  }

  function send(t: TemplateRow) {
    submit.mutate(t.id, {
      onSuccess: reportSubmit,
      onError: (e) => {
        if (e instanceof ApiError && e.status === 422) {
          Alert.alert('Faltan datos', 'La plantilla tiene datos por corregir antes de enviarla.');
          router.push({ pathname: '/config/template/[id]', params: { id: t.id } });
        } else Alert.alert('Meta no aceptó la plantilla', e instanceof ApiError ? e.message : 'Revisa tu conexión.');
      },
    });
  }

  function confirmDelete(t: TemplateRow) {
    Alert.alert(
      '¿Eliminar la plantilla?',
      t.meta_template_id
        ? `Se eliminará «${t.name}» aquí y también en tu cuenta de WhatsApp en Meta. Esta acción no se puede deshacer.`
        : `Se eliminará «${t.name}». Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () =>
            remove.mutate(t.id, {
              onError: (e) =>
                Alert.alert(
                  'No se pudo eliminar la plantilla',
                  e instanceof ApiError ? e.message : 'Revisa tu conexión.',
                ),
            }),
        },
      ],
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }>
        <Text muted>
          Crea tus plantillas de WhatsApp y envíalas a Meta para su aprobación. Solo las plantillas aprobadas se pueden
          enviar.
        </Text>
        {isAdmin ? (
          <Button title="Sincronizar con Meta" variant="secondary" onPress={runSync} loading={sync.isPending} />
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map((f) => {
            const on = f.value === filter;
            return (
              <Pressable
                key={f.value}
                onPress={() => setFilter(f.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[
                  styles.filter,
                  {
                    borderColor: on ? colors.primary : colors.border,
                    backgroundColor: on ? `${colors.primary}22` : 'transparent',
                  },
                ]}>
                <Text variant="label" color={on ? colors.primary : colors.text}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {rows.length === 0 ? (
          <View style={[styles.empty, { borderColor: colors.border }]}>
            {list.data?.length ? (
              <Text muted style={styles.center}>
                No hay plantillas con este estado.
              </Text>
            ) : (
              <>
                <Text variant="heading" style={styles.center}>
                  Aún no tienes plantillas
                </Text>
                <Text muted style={styles.center}>
                  WhatsApp solo te deja escribir libremente a un cliente durante las 24 horas siguientes a su último
                  mensaje. Fuera de esa ventana, y para campañas y recordatorios, necesitas plantillas aprobadas por
                  Meta.
                </Text>
              </>
            )}
          </View>
        ) : (
          rows.map((t) => {
            const editable = isAdmin && (t.status === 'Draft' || t.status === 'Rejected');
            const sample = Object.fromEntries((t.draft?.variables ?? []).map((v) => [v.key, v.example || v.label]));
            const body =
              t.category === 'Authentication'
                ? authenticationText(t.language).body.replace('{code}', '123456')
                : fillVariables(t.draft?.body ?? t.body_text ?? '', sample);
            const color = statusColor(t.status, colors);
            return (
              <Pressable
                key={t.id}
                onPress={() => router.push({ pathname: '/config/template/[id]', params: { id: t.id } })}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.card,
                  { backgroundColor: pressed ? colors.surfaceAlt : colors.surface, borderColor: colors.border },
                ]}>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {titleFromName(t.name)}
                    </Text>
                    <Text variant="caption" muted numberOfLines={1}>
                      {t.name} · {CATEGORY_LABELS[t.category] ?? t.category} · {t.language}
                    </Text>
                  </View>
                  <View style={[styles.badge, { borderColor: color, backgroundColor: `${color}22` }]}>
                    <Text variant="caption" color={color} style={styles.bold}>
                      {STATUS_LABELS[t.status] ?? t.status}
                    </Text>
                  </View>
                </View>
                <Text numberOfLines={4} muted>
                  {body}
                </Text>
                {t.status === 'Rejected' && t.rejection_reason ? (
                  <Text variant="caption" color={colors.danger}>
                    Motivo del rechazo: {t.rejection_reason}
                  </Text>
                ) : null}
                {isAdmin ? (
                  <View style={styles.actions}>
                    {editable ? (
                      <Small label="Enviar a revisión" onPress={() => send(t)} disabled={submit.isPending} primary />
                    ) : null}
                    <Small label="Eliminar" onPress={() => confirmDelete(t)} danger />
                  </View>
                ) : null}
              </Pressable>
            );
          })
        )}
      </ScrollView>
      {isAdmin ? (
        <Fab
          icon="add"
          label="Nueva plantilla"
          onPress={() => router.push({ pathname: '/config/template/[id]', params: { id: 'new' } })}
        />
      ) : null}
    </View>
  );
}

function Small({
  label,
  onPress,
  disabled,
  primary,
  danger,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  const c = danger ? colors.danger : primary ? colors.primary : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      hitSlop={6}
      style={[styles.small, { borderColor: c, opacity: disabled ? 0.5 : 1 }]}>
      <Text variant="caption" color={c} style={styles.bold}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  bold: { fontFamily: fonts.semibold },
  content: { padding: 16, gap: 12, paddingBottom: 96 },
  filters: { gap: 8 },
  filter: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.lg, padding: 24, gap: 8 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, padding: 14, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  actions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  small: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
});
