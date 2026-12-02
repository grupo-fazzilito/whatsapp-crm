import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { LostReasonsEditor } from '@/components/lost-reasons-editor';
import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import {
  FACT_LABELS,
  STAGE_COLORS,
  STAGE_FACTS,
  useAddStage,
  useDeletePipeline,
  useDeleteStage,
  usePipelineRows,
  useSavePipeline,
  useStageRows,
  type StageInput,
} from '@/lib/pipelines';
import { useSession } from '@/providers/session';
import { radius, useTheme } from '@/theme';

type Draft = { name: string; stages: StageInput[] };

/** Web "Administrar embudo" (admins): name, stages (order, colour, AI meaning), lost reasons, delete. */
export default function PipelineSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { can } = useSession();
  const pipelines = usePipelineRows();
  const stages = useStageRows(id ?? null);
  const save = useSavePipeline();
  const addStage = useAddStage();
  const deleteStage = useDeleteStage();
  const deletePipeline = useDeletePipeline();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [colorFor, setColorFor] = useState<string | null>(null);
  const [aiFor, setAiFor] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<string>(STAGE_COLORS[0]);

  const pipeline = pipelines.data?.find((p) => p.id === id);
  if (!draft && pipeline && stages.data)
    setDraft({
      name: pipeline.name,
      stages: stages.data.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color || STAGE_COLORS[0],
        ai_hint: s.ai_hint,
        ai_events: s.ai_events ?? [],
      })),
    });

  if (!can('admin'))
    return <StateView icon="lock-closed-outline" title="Solo los administradores pueden cambiar el embudo" />;
  if (pipelines.isError || stages.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No pudimos cargar el embudo"
        action={{ title: 'Reintentar', onPress: () => (pipelines.refetch(), stages.refetch()) }}
      />
    );
  if (!draft) return <StateView loading />;

  const setStage = (sid: string, patch: Partial<StageInput>) =>
    setDraft({ ...draft, stages: draft.stages.map((s) => (s.id === sid ? { ...s, ...patch } : s)) });

  function moveStage(i: number, dir: -1 | 1) {
    if (!draft) return;
    const j = i + dir;
    if (j < 0 || j >= draft.stages.length) return;
    const next = [...draft.stages];
    [next[i], next[j]] = [next[j], next[i]];
    setDraft({ ...draft, stages: next });
  }

  /** A fact belongs to one stage only: ticking it here takes it from the others. */
  function toggleFact(sid: string, fact: string) {
    if (!draft) return;
    const owner = draft.stages.find((s) => s.id === sid);
    const on = !owner?.ai_events.includes(fact);
    setDraft({
      ...draft,
      stages: draft.stages.map((s) =>
        s.id === sid
          ? { ...s, ai_events: on ? [...s.ai_events, fact] : s.ai_events.filter((e) => e !== fact) }
          : on
            ? { ...s, ai_events: s.ai_events.filter((e) => e !== fact) }
            : s,
      ),
    });
  }

  function add() {
    const name = newName.trim();
    if (!name || !draft || !id) return;
    addStage.mutate(
      { pipelineId: id, name, color: newColor, position: draft.stages.length },
      {
        onSuccess: ({ stage }) => {
          setDraft((d) =>
            d
              ? {
                  ...d,
                  stages: [
                    ...d.stages,
                    { id: stage.id, name: stage.name, color: stage.color || newColor, ai_hint: null, ai_events: [] },
                  ],
                }
              : d,
          );
          setNewName('');
        },
        onError: () => Alert.alert('No se pudo agregar la etapa'),
      },
    );
  }

  function remove(s: StageInput) {
    Alert.alert(`Eliminar etapa «${s.name}»`, undefined, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () =>
          deleteStage.mutate(s.id, {
            onSuccess: () => setDraft((d) => (d ? { ...d, stages: d.stages.filter((x) => x.id !== s.id) } : d)),
            onError: (e) =>
              Alert.alert(
                e instanceof ApiError && e.status === 409
                  ? 'Mueve o elimina primero los negocios de esta etapa'
                  : 'No se pudo eliminar la etapa',
              ),
          }),
      },
    ]);
  }

  function submit() {
    if (!draft || !id) return;
    save.mutate(
      {
        id,
        name: draft.name.trim(),
        stages: draft.stages
          .filter((s) => s.name.trim())
          .map((s) => ({ ...s, name: s.name.trim(), ai_hint: s.ai_hint?.trim() || null })),
      },
      {
        onSuccess: () => {
          Alert.alert('Embudo guardado');
          router.back();
        },
        onError: () => Alert.alert('No se pudo guardar el embudo'),
      },
    );
  }

  function confirmDelete() {
    Alert.alert('Eliminar embudo', 'Se eliminarán todos los negocios de este embudo. No se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () =>
          id &&
          deletePipeline.mutate(id, {
            onSuccess: () => router.back(),
            onError: () => Alert.alert('No se pudo eliminar el embudo'),
          }),
      },
    ]);
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <TextField
        label="Nombre del embudo"
        value={draft.name}
        onChangeText={(v) => setDraft({ ...draft, name: v })}
        maxLength={120}
      />

      <Section title="Etapas">
        <View style={styles.pad}>
          <Text variant="caption" muted>
            Toca ✨ en una etapa para decirle a la IA cuándo un cliente pasa ahí, o qué hecho lo mueve solo.
          </Text>
        </View>
        {draft.stages.map((s, i) => {
          const aiOn = !!s.ai_hint?.trim() || s.ai_events.length > 0;
          return (
            <View key={s.id} style={[styles.stage, { borderTopColor: colors.border }]}>
              <View style={styles.stageRow}>
                <Pressable
                  onPress={() => setColorFor(colorFor === s.id ? null : s.id)}
                  accessibilityRole="button"
                  accessibilityLabel="Cambiar color"
                  hitSlop={8}
                  style={[styles.swatch, { backgroundColor: s.color }]}
                />
                <View style={styles.flex}>
                  <TextField
                    label="Nombre de la etapa"
                    value={s.name}
                    onChangeText={(v) => setStage(s.id, { name: v })}
                    maxLength={100}
                  />
                </View>
              </View>
              {colorFor === s.id ? (
                <ColorChips value={s.color} onChange={(c) => (setStage(s.id, { color: c }), setColorFor(null))} />
              ) : null}
              <View style={styles.tools}>
                <IconButton
                  icon="arrow-up"
                  label={`Subir ${s.name}`}
                  disabled={i === 0}
                  onPress={() => moveStage(i, -1)}
                />
                <IconButton
                  icon="arrow-down"
                  label={`Bajar ${s.name}`}
                  disabled={i === draft.stages.length - 1}
                  onPress={() => moveStage(i, 1)}
                />
                <IconButton
                  icon="sparkles"
                  label={`Qué significa «${s.name}» para la IA`}
                  active={aiOn || aiFor === s.id}
                  onPress={() => setAiFor(aiFor === s.id ? null : s.id)}
                />
                <View style={styles.flex} />
                <IconButton icon="trash-outline" label={`Eliminar etapa ${s.name}`} danger onPress={() => remove(s)} />
              </View>
              {aiFor === s.id ? (
                <View style={styles.ai}>
                  <TextField
                    label="Cuándo pasa un cliente a esta etapa (la IA lo lee)"
                    value={s.ai_hint ?? ''}
                    onChangeText={(v) => setStage(s.id, { ai_hint: v })}
                    placeholder="Ej.: pidió una cotización o preguntó por formas de pago"
                    maxLength={500}
                    multiline
                    style={styles.multiline}
                  />
                  <Text variant="label" muted>
                    Mover aquí automáticamente cuando:
                  </Text>
                  <View style={styles.wrap}>
                    {STAGE_FACTS.map((f) => {
                      const on = s.ai_events.includes(f);
                      return (
                        <Pressable
                          key={f}
                          onPress={() => toggleFact(s.id, f)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          style={[
                            styles.chip,
                            {
                              borderColor: on ? colors.primary : colors.border,
                              backgroundColor: on ? `${colors.primary}1f` : 'transparent',
                            },
                          ]}>
                          <Ionicons
                            name={on ? 'checkbox' : 'square-outline'}
                            size={16}
                            color={on ? colors.primary : colors.textMuted}
                          />
                          <Text variant="caption">{FACT_LABELS[f]}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>
          );
        })}
        <View style={[styles.stage, { borderTopColor: colors.border }]}>
          <ColorChips value={newColor} onChange={setNewColor} />
          <TextField
            label="Nombre de la nueva etapa"
            value={newName}
            onChangeText={setNewName}
            onSubmitEditing={add}
            returnKeyType="done"
            maxLength={100}
          />
          <Button
            title="Agregar"
            variant="secondary"
            onPress={add}
            disabled={!newName.trim()}
            loading={addStage.isPending}
          />
        </View>
      </Section>

      <Button title="Guardar cambios" onPress={submit} disabled={!draft.name.trim()} loading={save.isPending} />

      <LostReasonsEditor />

      <Button
        title="Crear otro embudo"
        variant="secondary"
        onPress={() => router.navigate(`/pipelines?new=${Date.now()}`)}
      />
      <Button title="Eliminar embudo" variant="danger" onPress={confirmDelete} loading={deletePipeline.isPending} />
    </ScrollView>
  );
}

function ColorChips({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      {STAGE_COLORS.map((c) => (
        <Pressable
          key={c}
          onPress={() => onChange(c)}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === c }}
          accessibilityLabel={`Color ${c}`}
          hitSlop={4}
          style={[styles.color, { backgroundColor: c, borderColor: value === c ? colors.text : 'transparent' }]}
        />
      ))}
    </View>
  );
}

function IconButton({
  icon,
  label,
  onPress,
  disabled,
  active,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  const tint = danger ? colors.danger : active ? colors.primary : colors.textMuted;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={[
        styles.iconBtn,
        { borderColor: colors.border, opacity: disabled ? 0.35 : 1 },
        active ? { backgroundColor: `${colors.primary}1f`, borderColor: colors.primary } : null,
      ]}>
      <Ionicons name={icon} size={18} color={tint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 16, paddingBottom: 48 },
  pad: { padding: 14 },
  stage: { padding: 14, gap: 10, borderTopWidth: StyleSheet.hairlineWidth },
  stageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  swatch: { width: 32, height: 32, borderRadius: 16, marginBottom: 8 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ai: { gap: 10 },
  multiline: { minHeight: 70, textAlignVertical: 'top' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  color: { width: 28, height: 28, borderRadius: 14, borderWidth: 2 },
});
