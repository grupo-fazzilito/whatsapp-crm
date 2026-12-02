import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Fab } from '@/components/ui/fab';
import { Section } from '@/components/ui/section';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import { useCustomFields, useDeleteCustomField, useSaveCustomField } from '@/lib/settings-queries';
import type { CustomField, CustomFieldType } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

const TYPES: { id: CustomFieldType; label: string }[] = [
  { id: 'text', label: 'Texto' },
  { id: 'number', label: 'Número' },
  { id: 'date', label: 'Fecha' },
  { id: 'select', label: 'Lista de opciones' },
  { id: 'boolean', label: 'Sí / No' },
];
const ERRORS: Record<string, string> = {
  name: 'Escribe un nombre.',
  type: 'Tipo no válido.',
  options: 'Agrega al menos una opción.',
  duplicate: 'Ya existe un campo con ese nombre.',
};
type Draft = { id?: string; field_name: string; field_type: CustomFieldType; options: string };

const fail = (err: unknown) =>
  Alert.alert(
    'No se pudo guardar',
    err instanceof ApiError ? (ERRORS[err.message] ?? err.message) : 'Revisa tu conexión.',
  );

/** Web Ajustes › Campos personalizados (admins create and change; everyone sees them). */
export default function CustomFieldsScreen() {
  const { colors } = useTheme();
  const isAdmin = useSession().can('admin');
  const fields = useCustomFields();
  const save = useSaveCustomField();
  const remove = useDeleteCustomField();
  const [draft, setDraft] = useState<Draft | null>(null);

  if (fields.isPending) return <StateView loading />;
  if (fields.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No se pudieron cargar los campos"
        action={{ title: 'Reintentar', onPress: () => fields.refetch() }}
      />
    );

  const open = (f: CustomField) =>
    setDraft({
      id: f.id,
      field_name: f.field_name,
      field_type: f.field_type,
      options: (f.field_options ?? []).join('\n'),
    });

  function confirmDelete(d: Draft) {
    Alert.alert(
      'Eliminar campo',
      `¿Eliminar el campo «${d.field_name}»? Se borrará el valor que tenga en cada contacto.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => remove.mutate(d.id!, { onSuccess: () => setDraft(null), onError: fail }),
        },
      ],
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text muted>
          Datos propios de tus clientes (cumpleaños, ciudad, plan, fuente…). Aparecen en la ficha del contacto y en el
          chat.
        </Text>
        {!isAdmin ? (
          <Text variant="caption" muted>
            Solo un administrador puede crear o cambiar campos.
          </Text>
        ) : null}
        <Section title="Campos">
          {fields.data.length === 0 ? (
            <Text muted style={styles.inner}>
              Todavía no hay campos personalizados.
            </Text>
          ) : (
            fields.data.map((f, i) => (
              <Pressable
                key={f.id}
                disabled={!isAdmin}
                onPress={() => open(f)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.row,
                  i < fields.data.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                  pressed && { backgroundColor: colors.surfaceAlt },
                ]}>
                <View style={styles.flex}>
                  <Text variant="label">{f.field_name}</Text>
                  <Text variant="caption" muted numberOfLines={1}>
                    {TYPES.find((t) => t.id === f.field_type)?.label}
                    {f.field_type === 'select' && f.field_options?.length ? ` · ${f.field_options.join(', ')}` : ''}
                  </Text>
                </View>
                {isAdmin ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
              </Pressable>
            ))
          )}
        </Section>
      </ScrollView>

      {isAdmin ? (
        <Fab
          icon="add"
          label="Agregar campo"
          onPress={() => setDraft({ field_name: '', field_type: 'text', options: '' })}
        />
      ) : null}

      <Sheet
        visible={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? 'Editar campo' : 'Agregar campo'}
        footer={
          draft ? (
            <View style={styles.footer}>
              <Button
                title="Guardar"
                disabled={!draft.field_name.trim()}
                loading={save.isPending}
                onPress={() =>
                  save.mutate(
                    {
                      id: draft.id,
                      field_name: draft.field_name.trim(),
                      field_type: draft.field_type,
                      field_options:
                        draft.field_type === 'select'
                          ? draft.options
                              .split('\n')
                              .map((o) => o.trim())
                              .filter(Boolean)
                          : null,
                    },
                    { onSuccess: () => setDraft(null), onError: fail },
                  )
                }
              />
              {draft.id ? <Button title="Eliminar" variant="danger" onPress={() => confirmDelete(draft)} /> : null}
            </View>
          ) : undefined
        }>
        {draft ? (
          <View style={styles.form}>
            <TextField
              label="Nombre del campo"
              value={draft.field_name}
              onChangeText={(v) => setDraft({ ...draft, field_name: v })}
              placeholder="Ej.: Cumpleaños"
              maxLength={100}
            />
            <View>
              <Text variant="label" muted>
                Tipo
              </Text>
              {TYPES.map((t) => (
                <SheetOption
                  key={t.id}
                  label={t.label}
                  selected={draft.field_type === t.id}
                  onPress={() => setDraft({ ...draft, field_type: t.id })}
                />
              ))}
            </View>
            {draft.field_type === 'select' ? (
              <View style={styles.gap}>
                <TextField
                  label="Opciones"
                  value={draft.options}
                  onChangeText={(v) => setDraft({ ...draft, options: v })}
                  multiline
                  placeholder={'Lima\nArequipa\nCusco'}
                  style={styles.multiline}
                />
                <Text variant="caption" muted>
                  Una opción por línea.
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 12, paddingBottom: 100 },
  inner: { paddingHorizontal: 14, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  form: { gap: 14, paddingHorizontal: 8 },
  gap: { gap: 6 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  footer: { gap: 8 },
});
