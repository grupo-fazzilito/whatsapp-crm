import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Fab } from '@/components/ui/fab';
import { Section } from '@/components/ui/section';
import { Sheet } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import { useDeleteTag, useSaveTag, useTagList, type TagFull } from '@/lib/settings-queries';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

const COLORS = ['#ef4444', '#f97316', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'];
type Draft = { id?: string; name: string; color: string; ai_hint: string };

const fail = (err: unknown) =>
  Alert.alert('No se pudo guardar la etiqueta', err instanceof ApiError ? err.message : 'Revisa tu conexión.');

/** Web Ajustes › Etiquetas: everyone creates; admins edit and delete (same as the web). */
export default function TagsScreen() {
  const { colors } = useTheme();
  const isAdmin = useSession().can('admin');
  const tags = useTagList();
  const save = useSaveTag();
  const remove = useDeleteTag();
  const [draft, setDraft] = useState<Draft | null>(null);

  if (tags.isPending) return <StateView loading />;
  if (tags.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No se pudieron cargar las etiquetas"
        action={{ title: 'Reintentar', onPress: () => tags.refetch() }}
      />
    );

  const open = (t: TagFull) =>
    setDraft({ id: t.id, name: t.name, color: t.color || COLORS[3], ai_hint: t.ai_hint ?? '' });

  function confirmDelete(d: Draft) {
    Alert.alert('Eliminar etiqueta', `¿Eliminar la etiqueta «${d.name}»? Se quitará de todos los contactos.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => remove.mutate(d.id!, { onSuccess: () => setDraft(null), onError: fail }),
      },
    ]);
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={tags.isRefetching}
            onRefresh={() => void tags.refetch()}
            tintColor={colors.primary}
          />
        }>
        <Text muted>
          Organiza a tus clientes con etiquetas de colores. Si le dices a la IA cuándo usar cada una, el agente las pone
          solo.
        </Text>
        <Section title={`Etiquetas · ${tags.data.length}`}>
          {tags.data.length === 0 ? (
            <Text muted style={styles.inner}>
              Aún no hay etiquetas. Crea etiquetas para clasificar a tus clientes.
            </Text>
          ) : (
            tags.data.map((t, i) => (
              <Pressable
                key={t.id}
                disabled={!isAdmin}
                onPress={() => open(t)}
                accessibilityRole="button"
                accessibilityLabel={`Editar la etiqueta ${t.name}`}
                style={({ pressed }) => [
                  styles.row,
                  i < tags.data.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                  pressed && { backgroundColor: colors.surfaceAlt },
                ]}>
                <View style={[styles.swatch, { backgroundColor: t.color || colors.textMuted }]} />
                <View style={styles.flex}>
                  <Text variant="label">{t.name}</Text>
                  <Text variant="caption" muted numberOfLines={2}>
                    {t.ai_hint || (isAdmin ? 'Toca para decirle a la IA cuándo ponerla' : '')}
                  </Text>
                </View>
                {isAdmin ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
              </Pressable>
            ))
          )}
        </Section>
      </ScrollView>

      <Fab icon="add" label="Nueva etiqueta" onPress={() => setDraft({ name: '', color: COLORS[3], ai_hint: '' })} />

      <Sheet
        visible={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? 'Editar etiqueta' : 'Nueva etiqueta'}
        footer={
          draft ? (
            <View style={styles.footer}>
              <Button
                title="Guardar"
                disabled={!draft.name.trim()}
                loading={save.isPending}
                onPress={() =>
                  save.mutate(
                    {
                      id: draft.id,
                      name: draft.name.trim(),
                      color: draft.color,
                      ai_hint: draft.ai_hint.trim() || null,
                    },
                    { onSuccess: () => setDraft(null), onError: fail },
                  )
                }
              />
              {draft.id && isAdmin ? (
                <Button title="Eliminar etiqueta" variant="danger" onPress={() => confirmDelete(draft)} />
              ) : null}
            </View>
          ) : undefined
        }>
        {draft ? (
          <View style={styles.form}>
            <TextField
              label="Nombre"
              value={draft.name}
              onChangeText={(v) => setDraft({ ...draft, name: v })}
              placeholder="Ej.: Cliente VIP"
              maxLength={100}
            />
            <View style={styles.gap}>
              <Text variant="label" muted>
                Color
              </Text>
              <View style={styles.colors}>
                {COLORS.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setDraft({ ...draft, color: c })}
                    accessibilityRole="button"
                    accessibilityLabel={`Color ${c}`}
                    accessibilityState={{ selected: draft.color === c }}
                    style={[
                      styles.color,
                      { backgroundColor: c, borderColor: draft.color === c ? colors.text : 'transparent' },
                    ]}>
                    {draft.color === c ? <Ionicons name="checkmark" size={18} color="#fff" /> : null}
                  </Pressable>
                ))}
              </View>
            </View>
            <TextField
              label="Cuándo la pone la IA"
              value={draft.ai_hint}
              onChangeText={(v) => setDraft({ ...draft, ai_hint: v })}
              placeholder="Ej.: el cliente pregunta por ortodoncia o brackets"
              multiline
              maxLength={300}
              style={styles.multiline}
            />
            <Text variant="caption" muted>
              Si lo dejas vacío, el agente solo la pone cuando el nombre lo deja muy claro. Cada etiqueta que pone usa
              tokens de IA.
            </Text>
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 16, paddingBottom: 100 },
  inner: { paddingHorizontal: 14, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  swatch: { width: 16, height: 16, borderRadius: 8 },
  form: { gap: 14, paddingHorizontal: 8 },
  gap: { gap: 8 },
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  color: { width: 38, height: 38, borderRadius: 19, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  multiline: { minHeight: 70, textAlignVertical: 'top' },
  footer: { gap: 8 },
});
