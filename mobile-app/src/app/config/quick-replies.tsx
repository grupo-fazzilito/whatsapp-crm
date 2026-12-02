import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Fab } from '@/components/ui/fab';
import { Section } from '@/components/ui/section';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError, uploadAttachment } from '@/lib/api';
import { attachmentKind, pickFile, type PickSource } from '@/lib/pick-file';
import {
  removeQuickReplyFiles,
  useDeleteQuickReply,
  useQuickReplyList,
  useSaveQuickReply,
  type QuickReplyFull,
} from '@/lib/settings-queries';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

const VARIABLES = ['nombre', 'negocio', 'agente', 'fecha'];
const MAX_FILES = 5;
const SHORTCUT_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/;
const ERRORS: Record<string, string> = {
  invalid_shortcut: 'El atajo solo puede tener minúsculas, números, - y _',
  title_required: 'El título es obligatorio',
  body_too_long: 'El mensaje es demasiado largo',
  empty_reply: 'Escribe un mensaje o añade un archivo',
  invalid_attachments: 'Algún archivo no es válido',
  shortcut_taken: 'Ya existe una respuesta con ese atajo',
  only_admins_share: 'Solo los administradores pueden compartir respuestas',
};
const EXAMPLES = [
  {
    shortcut: 'saludo',
    title: 'Saludo',
    body: '¡Hola {nombre}! 👋 Gracias por escribir a {negocio}. Soy {agente}, ¿en qué te puedo ayudar?',
  },
  {
    shortcut: 'horario',
    title: 'Horario de atención',
    body: 'Atendemos de lunes a sábado de 9:00 a. m. a 7:00 p. m. Los domingos descansamos.',
  },
  {
    shortcut: 'pago',
    title: 'Medios de pago',
    body: 'Puedes pagar con Yape, Plin o transferencia bancaria. Cuando realices el pago, envíanos la captura por aquí, por favor. 🙌',
  },
];

type Draft = {
  id?: string;
  shortcut: string;
  title: string;
  body: string;
  attachments: QuickReplyFull['attachments'];
  is_shared: boolean;
};

const fail = (err: unknown) =>
  Alert.alert(
    'No se pudo guardar la respuesta',
    err instanceof ApiError ? (ERRORS[err.message] ?? err.message) : 'Revisa tu conexión.',
  );

/** Web Ajustes › Respuestas rápidas: personal ones for everyone; shared ones for admins. */
export default function QuickRepliesScreen() {
  const { colors } = useTheme();
  const { can, user } = useSession();
  const isAdmin = can('admin');
  const list = useQuickReplyList();
  const save = useSaveQuickReply();
  const remove = useDeleteQuickReply();
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [uploading, setUploading] = useState(false);
  // Files uploaded in this edit; dropped ones are deleted when the sheet closes.
  const uploads = useRef<string[]>([]);

  if (list.isPending) return <StateView loading />;
  if (list.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No se pudieron cargar las respuestas rápidas"
        action={{ title: 'Reintentar', onPress: () => list.refetch() }}
      />
    );

  const canManage = (qr: QuickReplyFull) => (qr.is_shared ? isAdmin : qr.created_by === user?.id);
  const q = query.trim().toLowerCase().replace(/^\//, '');
  const rows = list.data.filter(
    (r) => !q || r.shortcut.includes(q) || r.title.toLowerCase().includes(q) || r.body.toLowerCase().includes(q),
  );

  function openNew(preset?: Partial<Draft>) {
    uploads.current = [];
    setDraft({ shortcut: '', title: '', body: '', attachments: [], is_shared: isAdmin, ...preset });
  }

  function close(keep: Draft['attachments'] = []) {
    const keepPaths = new Set(keep.map((a) => a.path));
    const orphan = uploads.current.filter((p) => !keepPaths.has(p));
    uploads.current = [];
    if (orphan.length) void removeQuickReplyFiles(orphan);
    setDraft(null);
  }

  async function addFile(source: PickSource) {
    if (!draft) return;
    if (draft.attachments.length >= MAX_FILES) return Alert.alert(`Máximo ${MAX_FILES} archivos por respuesta`);
    try {
      const f = await pickFile(source);
      if (!f) return;
      setUploading(true);
      const up = await uploadAttachment(f, 'quick-replies');
      uploads.current.push(up.path);
      setDraft((d) =>
        d
          ? {
              ...d,
              attachments: [
                ...d.attachments,
                { path: up.path, type: attachmentKind(f.type), name: f.name.slice(0, 120) },
              ],
            }
          : d,
      );
    } catch (err) {
      Alert.alert('No se pudo subir el archivo', err instanceof Error ? err.message : 'Revisa tu conexión.');
    } finally {
      setUploading(false);
    }
  }

  function submit() {
    if (!draft) return;
    if (!SHORTCUT_RE.test(draft.shortcut)) return Alert.alert(ERRORS.invalid_shortcut);
    const { id, ...rest } = draft;
    save.mutate(
      {
        id,
        shortcut: rest.shortcut,
        title: rest.title.trim(),
        body: rest.body,
        attachments: rest.attachments,
        ...(isAdmin ? { is_shared: rest.is_shared } : {}),
      },
      { onSuccess: () => close(draft.attachments), onError: fail },
    );
  }

  function confirmDelete(d: Draft) {
    Alert.alert('Eliminar respuesta', `¿Eliminar la respuesta /${d.shortcut}? Esta acción no se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => remove.mutate(d.id!, { onSuccess: () => close(), onError: fail }),
      },
    ]);
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text muted>
          Escribe / en el chat para insertarlas. Puedes usar las variables {'{nombre}'}, {'{negocio}'}, {'{agente}'} y{' '}
          {'{fecha}'}.
        </Text>
        {list.data.length ? (
          <View style={[styles.search, { backgroundColor: colors.surfaceAlt }]}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar respuesta"
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
              autoCapitalize="none"
            />
          </View>
        ) : null}

        {list.data.length === 0 ? (
          <Section title="Aún no hay respuestas rápidas">
            <Text muted style={styles.inner}>
              Crea atajos para lo que respondes todos los días. Algunos ejemplos para empezar:
            </Text>
            {EXAMPLES.map((e) => (
              <SheetOption
                key={e.shortcut}
                label={`/${e.shortcut} · ${e.title}`}
                description={e.body}
                onPress={() => openNew(e)}
              />
            ))}
          </Section>
        ) : (
          <Section title={`Respuestas · ${rows.length}`}>
            {rows.length === 0 ? (
              <Text muted style={styles.inner}>
                No hay respuestas que coincidan.
              </Text>
            ) : (
              rows.map((r, i) => {
                const manage = canManage(r);
                return (
                  <Pressable
                    key={r.id}
                    disabled={!manage}
                    onPress={() => {
                      uploads.current = [];
                      setDraft({
                        id: r.id,
                        shortcut: r.shortcut,
                        title: r.title,
                        body: r.body,
                        attachments: r.attachments ?? [],
                        is_shared: r.is_shared,
                      });
                    }}
                    style={({ pressed }) => [
                      styles.row,
                      i < rows.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: colors.border,
                      },
                      pressed && { backgroundColor: colors.surfaceAlt },
                    ]}>
                    <View style={styles.flex}>
                      <View style={styles.line}>
                        <Text variant="label" color={colors.primary}>
                          /{r.shortcut}
                        </Text>
                        <Text variant="label" numberOfLines={1} style={styles.flex}>
                          {r.title}
                        </Text>
                        <View style={[styles.badge, { backgroundColor: colors.surfaceAlt }]}>
                          <Text variant="caption" muted>
                            {r.is_shared ? 'Compartida' : 'Personal'}
                          </Text>
                        </View>
                      </View>
                      <Text variant="caption" muted numberOfLines={2}>
                        {r.body}
                        {r.attachments?.length ? ` · 📎 ${r.attachments.length} archivos` : ''}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </Section>
        )}
      </ScrollView>

      <Fab icon="add" label="Nueva respuesta" onPress={() => openNew()} />

      <Sheet
        visible={!!draft}
        onClose={() => close(draft?.id ? draft.attachments : [])}
        title={draft?.id ? 'Editar respuesta' : 'Nueva respuesta'}
        footer={
          draft ? (
            <View style={styles.footer}>
              <Button
                title="Guardar"
                onPress={submit}
                disabled={!draft.shortcut || !draft.title.trim() || uploading}
                loading={save.isPending}
              />
              {draft.id ? <Button title="Eliminar" variant="danger" onPress={() => confirmDelete(draft)} /> : null}
            </View>
          ) : undefined
        }>
        {draft ? (
          <View style={styles.form}>
            <TextField
              label="Atajo"
              value={draft.shortcut}
              onChangeText={(v) =>
                setDraft({
                  ...draft,
                  shortcut: v
                    .toLowerCase()
                    .replace(/[^a-z0-9_-]/g, '')
                    .slice(0, 32),
                })
              }
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="saludo"
            />
            <Text variant="caption" muted>
              Minúsculas, números, - y _. Se usa escribiendo /atajo.
            </Text>
            <TextField
              label="Título"
              value={draft.title}
              onChangeText={(v) => setDraft({ ...draft, title: v })}
              maxLength={100}
            />
            <TextField
              label="Mensaje"
              value={draft.body}
              onChangeText={(v) => setDraft({ ...draft, body: v })}
              multiline
              maxLength={4000}
              style={styles.multiline}
            />
            <View style={styles.chips}>
              <Text variant="caption" muted>
                Variables:
              </Text>
              {VARIABLES.map((v) => (
                <Pressable
                  key={v}
                  onPress={() => setDraft({ ...draft, body: `${draft.body}{${v}}` })}
                  accessibilityRole="button"
                  accessibilityLabel={`Insertar {${v}}`}
                  style={[styles.chip, { borderColor: colors.border }]}>
                  <Text variant="caption">{`{${v}}`}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.gap}>
              <Text variant="label" muted>
                Archivos adjuntos
              </Text>
              {draft.attachments.map((a) => (
                <View key={a.path} style={[styles.file, { borderColor: colors.border }]}>
                  <Ionicons
                    name={
                      a.type === 'image'
                        ? 'image-outline'
                        : a.type === 'video'
                          ? 'videocam-outline'
                          : 'document-outline'
                    }
                    size={18}
                    color={colors.textMuted}
                  />
                  <Text numberOfLines={1} style={styles.flex}>
                    {a.name}
                  </Text>
                  <Pressable
                    onPress={() =>
                      setDraft({ ...draft, attachments: draft.attachments.filter((x) => x.path !== a.path) })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar ${a.name}`}
                    hitSlop={10}>
                    <Ionicons name="close" size={18} color={colors.danger} />
                  </Pressable>
                </View>
              ))}
              {uploading ? (
                <Text variant="caption" muted>
                  Subiendo archivo…
                </Text>
              ) : draft.attachments.length < MAX_FILES ? (
                <View style={styles.fileButtons}>
                  {(
                    [
                      ['library', 'images-outline', 'Galería'],
                      ['camera', 'camera-outline', 'Cámara'],
                      ['document', 'document-attach-outline', 'Documento'],
                    ] as const
                  ).map(([source, icon, label]) => (
                    <Pressable
                      key={source}
                      onPress={() => void addFile(source)}
                      accessibilityRole="button"
                      accessibilityLabel={`Añadir archivo: ${label}`}
                      style={[styles.fileButton, { borderColor: colors.border }]}>
                      <Ionicons name={icon} size={20} color={colors.primary} />
                      <Text variant="caption">{label}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <Text variant="caption" muted>
                  Máximo {MAX_FILES} archivos por respuesta
                </Text>
              )}
            </View>

            <View style={styles.switchRow}>
              <View style={styles.flex}>
                <Text>Compartir con todo el equipo</Text>
                {!isAdmin ? (
                  <Text variant="caption" muted>
                    Solo los administradores pueden compartir respuestas.
                  </Text>
                ) : null}
              </View>
              <Switch
                value={draft.is_shared}
                disabled={!isAdmin}
                onValueChange={(v) => setDraft({ ...draft, is_shared: v })}
                trackColor={{ true: colors.primary }}
                accessibilityLabel="Compartir con todo el equipo"
              />
            </View>
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 14, paddingBottom: 100 },
  inner: { paddingHorizontal: 14, paddingVertical: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.lg, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, paddingVertical: 10 },
  row: { paddingHorizontal: 14, paddingVertical: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 1, borderRadius: radius.pill },
  form: { gap: 12, paddingHorizontal: 8 },
  gap: { gap: 8 },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  file: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: radius.md, padding: 10 },
  fileButtons: { flexDirection: 'row', gap: 8 },
  fileButton: { flex: 1, alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: radius.md, paddingVertical: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  footer: { gap: 8 },
});
