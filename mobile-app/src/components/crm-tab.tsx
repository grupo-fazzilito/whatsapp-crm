import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { useNow } from '@/hooks/use-now';
import { ApiError } from '@/lib/api';
import { dueLabel } from '@/lib/format';
import { money } from '@/lib/labels';
import { lostReasons } from '@/lib/pipelines';
import {
  useCompleteTask,
  useContactDeals,
  useContactTasks,
  useCreateDeal,
  useCreateTask,
  useDealStatus,
  useMoveDeal,
  usePipelines,
} from '@/lib/queries';
import type { Deal } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

import { Button } from './ui/button';
import { Pill, Section } from './ui/section';
import { Sheet, SheetOption } from './ui/sheet';
import { Text } from './ui/text';
import { TextField } from './ui/text-field';

// Same defaults as the web (workspaces.settings.crm.lost_reasons has no GET endpoint).

const DUE_OPTIONS: { label: string; days: number | null }[] = [
  { label: 'Sin fecha', days: null },
  { label: 'Hoy', days: 0 },
  { label: 'Mañana', days: 1 },
  { label: 'En 3 días', days: 3 },
  { label: 'En 1 semana', days: 7 },
];

function dueAt(days: number | null): string | undefined {
  if (days === null) return undefined;
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(18, 0, 0, 0);
  return d.toISOString();
}

function fail(err: unknown) {
  Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión e inténtalo de nuevo.');
}

/** "CRM" tab: the contact's open deals and tasks. */
export function CrmTab({ contactId, conversationId }: { contactId: string; conversationId?: string }) {
  const { workspace } = useSession();
  const { colors } = useTheme();
  const deals = useContactDeals(contactId);
  const tasks = useContactTasks(contactId);
  const pipelines = usePipelines();
  const createDeal = useCreateDeal(contactId);
  const moveDeal = useMoveDeal(contactId);
  const dealStatus = useDealStatus(contactId);
  const createTask = useCreateTask(contactId);
  const completeTask = useCompleteTask(contactId);
  const now = useNow();

  const [dealSheet, setDealSheet] = useState<Deal | null>(null);
  const [lostFor, setLostFor] = useState<Deal | null>(null);
  const [newDeal, setNewDeal] = useState(false);
  const [dealForm, setDealForm] = useState({ title: '', value: '', pipelineId: '', stageId: '' });
  const [newTask, setNewTask] = useState(false);
  const [taskForm, setTaskForm] = useState<{ title: string; days: number | null }>({ title: '', days: 1 });

  const stagesOf = (pipelineId: string) => (pipelines.data?.stages ?? []).filter((s) => s.pipeline_id === pipelineId);

  function openNewDeal() {
    const p = pipelines.data?.pipelines[0];
    const s = p ? stagesOf(p.id)[0] : undefined;
    setDealForm({ title: '', value: '', pipelineId: p?.id ?? '', stageId: s?.id ?? '' });
    setNewDeal(true);
  }

  return (
    <View style={styles.wrap}>
      <Section title="Negocios abiertos" action={{ label: 'Nuevo', onPress: openNewDeal }}>
        {deals.isPending ? (
          <ActivityIndicator color={colors.primary} style={styles.inner} />
        ) : deals.data?.length ? (
          deals.data.map((d, i, all) => (
            <Pressable
              key={d.id}
              onPress={() => setDealSheet(d)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.item,
                i < all.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
                pressed && { backgroundColor: colors.surfaceAlt },
              ]}>
              <View style={styles.flex}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {d.title}
                </Text>
                <Text variant="caption" muted>
                  {[money(d.value, d.currency), d.pipeline?.name].filter(Boolean).join(' · ')}
                </Text>
              </View>
              {d.stage ? <Pill label={d.stage.name} color={d.stage.color} /> : null}
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))
        ) : (
          <Text muted style={styles.inner}>
            Sin negocios abiertos con este contacto.
          </Text>
        )}
      </Section>

      <Section title="Tareas" action={{ label: 'Nueva', onPress: () => setNewTask(true) }}>
        {tasks.isPending ? (
          <ActivityIndicator color={colors.primary} style={styles.inner} />
        ) : tasks.data?.length ? (
          tasks.data.map((t, i, all) => {
            const overdue = !!t.due_at && new Date(t.due_at).getTime() < now;
            return (
              <View
                key={t.id}
                style={[
                  styles.item,
                  i < all.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                ]}>
                <Pressable
                  onPress={() => completeTask.mutate(t.id, { onError: fail })}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Completar: ${t.title}`}>
                  <Ionicons name="ellipse-outline" size={24} color={colors.primary} />
                </Pressable>
                <View style={styles.flex}>
                  <Text>{t.title}</Text>
                  {t.due_at ? (
                    <Text variant="caption" color={overdue ? colors.danger : colors.textMuted}>
                      {overdue ? 'Vencida · ' : 'Vence '}
                      {dueLabel(t.due_at)}
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })
        ) : (
          <Text muted style={styles.inner}>
            Sin tareas pendientes.
          </Text>
        )}
      </Section>

      <Sheet visible={!!dealSheet} onClose={() => setDealSheet(null)} title={dealSheet?.title ?? ''}>
        {dealSheet ? (
          <>
            <Text variant="label" muted style={styles.group}>
              ETAPA
            </Text>
            {stagesOf(dealSheet.pipeline_id).map((s) => (
              <SheetOption
                key={s.id}
                label={s.name}
                icon={<View style={[styles.dot, { backgroundColor: s.color || colors.textMuted }]} />}
                selected={dealSheet.stage_id === s.id}
                onPress={() => {
                  const d = dealSheet;
                  setDealSheet(null);
                  moveDeal.mutate({ deal: d, stageId: s.id }, { onError: fail });
                }}
              />
            ))}
            <Text variant="label" muted style={styles.group}>
              CERRAR
            </Text>
            <SheetOption
              label="Ganado 🎉"
              icon={<Ionicons name="trophy-outline" size={22} color={colors.primary} />}
              onPress={() => {
                const d = dealSheet;
                setDealSheet(null);
                dealStatus.mutate({ id: d.id, status: 'won' }, { onError: fail });
              }}
            />
            <SheetOption
              label="Perdido"
              danger
              icon={<Ionicons name="close-circle-outline" size={22} color={colors.danger} />}
              onPress={() => {
                setLostFor(dealSheet);
                setDealSheet(null);
              }}
            />
          </>
        ) : null}
      </Sheet>

      <Sheet visible={!!lostFor} onClose={() => setLostFor(null)} title="¿Por qué se perdió?">
        {lostReasons(workspace?.settings).map((r) => (
          <SheetOption
            key={r}
            label={r}
            onPress={() => {
              const d = lostFor!;
              setLostFor(null);
              dealStatus.mutate({ id: d.id, status: 'lost', reason: r }, { onError: fail });
            }}
          />
        ))}
      </Sheet>

      <Sheet
        visible={newDeal}
        onClose={() => setNewDeal(false)}
        title="Nuevo negocio"
        footer={
          <Button
            title="Crear negocio"
            disabled={!dealForm.title.trim() || !dealForm.stageId}
            loading={createDeal.isPending}
            onPress={() => {
              const value = Number(dealForm.value.replace(',', '.'));
              createDeal.mutate(
                {
                  title: dealForm.title.trim(),
                  pipeline_id: dealForm.pipelineId,
                  stage_id: dealForm.stageId,
                  value: Number.isFinite(value) && value > 0 ? value : undefined,
                  conversation_id: conversationId,
                },
                { onSuccess: () => setNewDeal(false), onError: fail },
              );
            }}
          />
        }>
        {!pipelines.data?.pipelines.length ? (
          <Text muted style={styles.inner}>
            Aún no tienes embudos de venta. Créalos en whasalia.com, en CRM.
          </Text>
        ) : (
          <View style={styles.form}>
            <TextField
              label="Título"
              value={dealForm.title}
              onChangeText={(v) => setDealForm({ ...dealForm, title: v })}
              placeholder="Ej.: Pedido de 20 polos"
              maxLength={200}
            />
            <TextField
              label="Valor (opcional)"
              value={dealForm.value}
              onChangeText={(v) => setDealForm({ ...dealForm, value: v })}
              keyboardType="decimal-pad"
              placeholder="0.00"
            />
            {pipelines.data.pipelines.length > 1 ? (
              <View>
                <Text variant="label" muted>
                  Embudo
                </Text>
                {pipelines.data.pipelines.map((p) => (
                  <SheetOption
                    key={p.id}
                    label={p.name}
                    selected={dealForm.pipelineId === p.id}
                    onPress={() => setDealForm({ ...dealForm, pipelineId: p.id, stageId: stagesOf(p.id)[0]?.id ?? '' })}
                  />
                ))}
              </View>
            ) : null}
            <View>
              <Text variant="label" muted>
                Etapa
              </Text>
              {stagesOf(dealForm.pipelineId).map((s) => (
                <SheetOption
                  key={s.id}
                  label={s.name}
                  icon={<View style={[styles.dot, { backgroundColor: s.color || colors.textMuted }]} />}
                  selected={dealForm.stageId === s.id}
                  onPress={() => setDealForm({ ...dealForm, stageId: s.id })}
                />
              ))}
            </View>
          </View>
        )}
      </Sheet>

      <Sheet
        visible={newTask}
        onClose={() => setNewTask(false)}
        title="Nueva tarea"
        footer={
          <Button
            title="Crear tarea"
            disabled={!taskForm.title.trim()}
            loading={createTask.isPending}
            onPress={() =>
              createTask.mutate(
                { title: taskForm.title.trim(), due_at: dueAt(taskForm.days), conversation_id: conversationId },
                {
                  onSuccess: () => {
                    setNewTask(false);
                    setTaskForm({ title: '', days: 1 });
                  },
                  onError: fail,
                },
              )
            }
          />
        }>
        <View style={styles.form}>
          <TextField
            label="Tarea"
            value={taskForm.title}
            onChangeText={(v) => setTaskForm({ ...taskForm, title: v })}
            placeholder="Ej.: Llamar para confirmar el pedido"
            maxLength={300}
          />
          <View>
            <Text variant="label" muted>
              Vence
            </Text>
            {DUE_OPTIONS.map((o) => (
              <SheetOption
                key={o.label}
                label={o.label}
                selected={taskForm.days === o.days}
                onPress={() => setTaskForm({ ...taskForm, days: o.days })}
              />
            ))}
          </View>
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 20 },
  inner: { paddingHorizontal: 14, paddingVertical: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  group: { paddingHorizontal: 10, paddingTop: 10, paddingBottom: 2 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  form: { gap: 14, paddingHorizontal: 8 },
});
