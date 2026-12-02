import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { LOST_REASONS } from '@/components/crm-tab';
import { Button } from '@/components/ui/button';
import { Fab } from '@/components/ui/fab';
import { Segmented } from '@/components/ui/segmented';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import { money } from '@/lib/labels';
import {
  useContactList,
  useConversations,
  useDeleteDeal,
  usePipelineDeals,
  usePipelines,
  useSaveDeal,
  useSetDealStatus,
} from '@/lib/queries';
import type { PipelineDeal, PipelineStage } from '@/lib/types';
import { radius, useTheme } from '@/theme';

type Status = 'open' | 'won' | 'lost';
type Form = {
  id?: string;
  title: string;
  value: string;
  stageId: string;
  contact: { id: string; name: string } | null;
};

const fail = (err: unknown) =>
  Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión.');

/** Web "/pipelines": deals by stage, move them, mark won or lost, create. */
export default function PipelinesScreen() {
  const { colors } = useTheme();
  const pipelines = usePipelines();
  const [chosen, setChosen] = useState<string | null>(null);
  const pipelineId = chosen ?? pipelines.data?.pipelines[0]?.id ?? null;
  const deals = usePipelineDeals(pipelineId);
  const [status, setStatus] = useState<Status>('open');
  const [stageChoice, setStage] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [open, setOpen] = useState<PipelineDeal | null>(null);
  const [lostFor, setLostFor] = useState<PipelineDeal | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const setDealStatus = useSetDealStatus();
  const remove = useDeleteDeal();

  if (pipelines.isPending) return <StateView loading />;
  if (pipelines.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No pudimos cargar los embudos"
        action={{ title: 'Reintentar', onPress: () => pipelines.refetch() }}
      />
    );
  if (!pipelineId)
    return (
      <StateView
        icon="git-branch-outline"
        title="Aún no tienes embudos"
        message="Crea tu primer embudo de ventas en whasalia.com."
      />
    );

  const pipeline = pipelines.data.pipelines.find((p) => p.id === pipelineId);
  const stages = pipelines.data.stages
    .filter((s) => s.pipeline_id === pipelineId)
    .sort((a, b) => a.position - b.position);
  const stageId = stageChoice && stages.some((s) => s.id === stageChoice) ? stageChoice : (stages[0]?.id ?? null);
  const all = deals.data ?? [];
  const byStatus = all.filter((d) => d.status === status);
  const rows = status === 'open' ? byStatus.filter((d) => d.stage_id === stageId) : byStatus;
  const stageOf = (id: string) => stages.find((s) => s.id === id);

  function markLost(d: PipelineDeal, reason: string) {
    setDealStatus.mutate({ id: d.id, status: 'lost', reason }, { onSuccess: () => setLostFor(null), onError: fail });
  }

  function confirmDelete(d: PipelineDeal) {
    Alert.alert('Eliminar negocio', `Se borrará «${d.title}». No se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => remove.mutate(d.id, { onSuccess: () => setOpen(null), onError: fail }),
      },
    ]);
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <View style={[styles.top, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Pressable
          disabled={pipelines.data.pipelines.length < 2}
          onPress={() => setPicker(true)}
          accessibilityRole="button"
          accessibilityLabel={`Embudo ${pipeline?.name}${pipelines.data.pipelines.length > 1 ? ', cambiar' : ''}`}
          style={styles.pipelineName}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
            {pipeline?.name}
          </Text>
          {pipelines.data.pipelines.length > 1 ? (
            <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
          ) : null}
        </Pressable>
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'open', label: 'Abiertos' },
            { value: 'won', label: 'Ganados' },
            { value: 'lost', label: 'Perdidos' },
          ]}
        />
        {status === 'open' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {stages.map((s) => {
              const inStage = byStatus.filter((d) => d.stage_id === s.id);
              const total = inStage.reduce((n, d) => n + Number(d.value || 0), 0);
              const active = s.id === stageId;
              const color = s.color || colors.primary;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => setStage(s.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.stage,
                    {
                      borderColor: active ? color : colors.border,
                      backgroundColor: active ? `${color}1f` : 'transparent',
                    },
                  ]}>
                  <View style={styles.stageTop}>
                    <View style={[styles.dot, { backgroundColor: color }]} />
                    <Text variant="label" color={active ? colors.text : colors.textMuted} numberOfLines={1}>
                      {s.name} · {inStage.length}
                    </Text>
                  </View>
                  <Text variant="caption" muted>
                    {money(total, inStage[0]?.currency)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      <FlatList
        data={rows}
        keyExtractor={(d) => d.id}
        renderItem={({ item }) => (
          <DealRow
            deal={item}
            stage={stageOf(item.stage_id)}
            showStage={status !== 'open'}
            onPress={() => setOpen(item)}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={deals.isRefetching}
            onRefresh={() => void deals.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={rows.length ? styles.listPad : styles.flexGrow}
        ListEmptyComponent={
          deals.isPending ? (
            <StateView loading />
          ) : (
            <StateView
              icon="briefcase-outline"
              title={
                status === 'open'
                  ? 'Sin negocios en esta etapa'
                  : status === 'won'
                    ? 'Aún no hay ganados'
                    : 'Sin perdidos'
              }
              message={status === 'open' ? 'Crea uno con + o desde la ficha de un contacto.' : undefined}
            />
          )
        }
      />

      {status === 'open' && stageId ? (
        <Fab
          icon="add"
          label="Nuevo negocio"
          onPress={() => setForm({ title: '', value: '', stageId, contact: null })}
        />
      ) : null}

      <Sheet visible={picker} onClose={() => setPicker(false)} title="Embudo">
        {pipelines.data.pipelines.map((p) => (
          <SheetOption
            key={p.id}
            label={p.name}
            selected={p.id === pipelineId}
            onPress={() => {
              setChosen(p.id);
              setStage(null);
              setPicker(false);
            }}
          />
        ))}
      </Sheet>

      <DealSheet
        deal={open}
        stages={stages}
        onClose={() => setOpen(null)}
        onEdit={(d) => {
          setOpen(null);
          setForm({
            id: d.id,
            title: d.title,
            value: d.value ? String(d.value) : '',
            stageId: d.stage_id,
            contact: d.contact ? { id: d.contact.id, name: d.contact.name || d.contact.phone || 'Contacto' } : null,
          });
        }}
        onLost={(d) => {
          setOpen(null);
          setLostFor(d);
        }}
        onDelete={confirmDelete}
      />

      <Sheet visible={!!lostFor} onClose={() => setLostFor(null)} title="¿Por qué se perdió?">
        {LOST_REASONS.map((r) => (
          <SheetOption key={r} label={r} onPress={() => lostFor && markLost(lostFor, r)} />
        ))}
      </Sheet>

      <DealForm
        form={form}
        setForm={setForm}
        stages={stages}
        pipelineId={pipelineId}
        onDone={(stage) => {
          setForm(null);
          setStatus('open');
          setStage(stage);
        }}
      />
    </View>
  );
}

function DealRow({
  deal: d,
  stage,
  showStage,
  onPress,
}: {
  deal: PipelineDeal;
  stage?: PipelineStage;
  showStage: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const who = d.contact?.name || d.contact?.phone;
  const owner = d.assignee?.full_name || d.assignee?.email;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${d.title}, ${money(d.value, d.currency)}`}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' },
      ]}>
      <View style={styles.flex}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {d.title}
        </Text>
        <Text variant="caption" muted numberOfLines={1}>
          {[who, owner ? `Responsable: ${owner}` : null, showStage ? stage?.name : null].filter(Boolean).join(' · ') ||
            'Sin contacto'}
        </Text>
      </View>
      <Text variant="bodyStrong">{money(d.value, d.currency)}</Text>
    </Pressable>
  );
}

function DealSheet({
  deal,
  stages,
  onClose,
  onEdit,
  onLost,
  onDelete,
}: {
  deal: PipelineDeal | null;
  stages: PipelineStage[];
  onClose: () => void;
  onEdit: (d: PipelineDeal) => void;
  onLost: (d: PipelineDeal) => void;
  onDelete: (d: PipelineDeal) => void;
}) {
  const { colors } = useTheme();
  const save = useSaveDeal();
  const setStatus = useSetDealStatus();
  const conversations = useConversations();
  if (!deal) return null;
  const chat = deal.contact_id ? conversations.data?.find((c) => c.contact_id === deal.contact_id) : undefined;

  const move = (stageId: string) =>
    save.mutate(
      { id: deal.id, pipeline_id: deal.pipeline_id, stage_id: stageId, title: deal.title },
      { onSuccess: onClose, onError: fail },
    );
  const status = (s: 'won' | 'open') =>
    setStatus.mutate({ id: deal.id, status: s }, { onSuccess: onClose, onError: fail });

  return (
    <Sheet visible onClose={onClose} title={deal.title}>
      <Text muted style={styles.sheetMeta}>
        {[money(deal.value, deal.currency), deal.contact?.name || deal.contact?.phone].filter(Boolean).join(' · ')}
      </Text>
      {deal.status === 'open' ? (
        <>
          <Text variant="label" muted style={styles.sheetLabel}>
            Mover a
          </Text>
          {stages.map((s) => (
            <SheetOption
              key={s.id}
              label={s.name}
              icon={<View style={[styles.dot, { backgroundColor: s.color || colors.primary }]} />}
              selected={s.id === deal.stage_id}
              onPress={() => s.id !== deal.stage_id && move(s.id)}
            />
          ))}
          <Text variant="label" muted style={styles.sheetLabel}>
            Acciones
          </Text>
          <SheetOption
            label="Marcar como ganado"
            icon={<Ionicons name="trophy-outline" size={20} color={colors.primary} />}
            onPress={() => status('won')}
          />
          <SheetOption
            label="Marcar como perdido"
            icon={<Ionicons name="close-circle-outline" size={20} color={colors.warning} />}
            onPress={() => onLost(deal)}
          />
        </>
      ) : (
        <SheetOption
          label="Reabrir negocio"
          icon={<Ionicons name="refresh-outline" size={20} color={colors.primary} />}
          onPress={() => status('open')}
        />
      )}
      <SheetOption
        label="Editar"
        icon={<Ionicons name="create-outline" size={20} color={colors.textMuted} />}
        onPress={() => onEdit(deal)}
      />
      {deal.contact_id ? (
        <SheetOption
          label="Ver contacto"
          icon={<Ionicons name="person-outline" size={20} color={colors.textMuted} />}
          onPress={() => {
            onClose();
            router.push({ pathname: '/contact/[id]', params: { id: deal.contact_id! } });
          }}
        />
      ) : null}
      {chat ? (
        <SheetOption
          label="Abrir chat"
          icon={<Ionicons name="chatbubble-outline" size={20} color={colors.textMuted} />}
          onPress={() => {
            onClose();
            router.push({ pathname: '/conversation/[id]', params: { id: chat.id } });
          }}
        />
      ) : null}
      <SheetOption
        label="Eliminar"
        danger
        icon={<Ionicons name="trash-outline" size={20} color={colors.danger} />}
        onPress={() => onDelete(deal)}
      />
    </Sheet>
  );
}

function DealForm({
  form,
  setForm,
  stages,
  pipelineId,
  onDone,
}: {
  form: Form | null;
  setForm: (f: Form | null) => void;
  stages: PipelineStage[];
  pipelineId: string;
  onDone: (stageId: string) => void;
}) {
  const { colors } = useTheme();
  const save = useSaveDeal();
  const [query, setQuery] = useState('');
  const search = useDeferredValue(query.trim());
  const found = useContactList(search);
  if (!form) return null;
  const results = search ? (found.data?.pages[0]?.contacts ?? []).slice(0, 5) : [];
  const value = Number(form.value.replace(',', '.'));

  function submit() {
    if (!form) return;
    save.mutate(
      {
        id: form.id,
        pipeline_id: pipelineId,
        stage_id: form.stageId,
        title: form.title.trim(),
        value: form.value.trim() && Number.isFinite(value) ? value : 0,
        contact_id: form.contact?.id ?? null,
      },
      { onSuccess: () => onDone(form.stageId), onError: fail },
    );
  }

  return (
    <Sheet
      visible
      onClose={() => setForm(null)}
      title={form.id ? 'Editar negocio' : 'Nuevo negocio'}
      footer={<Button title="Guardar" onPress={submit} disabled={!form.title.trim()} loading={save.isPending} />}>
      <View style={styles.form}>
        <TextField
          label="Nombre del negocio"
          value={form.title}
          onChangeText={(v) => setForm({ ...form, title: v })}
          placeholder="Ej.: Pedido mayorista de María"
          maxLength={200}
        />
        <TextField
          label="Valor (S/)"
          value={form.value}
          onChangeText={(v) => setForm({ ...form, value: v })}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
        <View>
          <Text variant="label" muted>
            Etapa
          </Text>
          {stages.map((s) => (
            <SheetOption
              key={s.id}
              label={s.name}
              icon={<View style={[styles.dot, { backgroundColor: s.color || colors.primary }]} />}
              selected={form.stageId === s.id}
              onPress={() => setForm({ ...form, stageId: s.id })}
            />
          ))}
        </View>
        <View style={styles.gap}>
          {form.contact ? (
            <>
              <Text variant="label" muted>
                Contacto
              </Text>
              <SheetOption label={form.contact.name} selected onPress={() => setForm({ ...form, contact: null })} />
            </>
          ) : (
            <>
              <TextField
                label="Contacto (opcional)"
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar por nombre o teléfono"
                autoCorrect={false}
              />
              {results.map((c) => (
                <SheetOption
                  key={c.id}
                  label={c.name || c.phone || 'Sin nombre'}
                  description={c.name ? c.phone : null}
                  onPress={() => {
                    setForm({ ...form, contact: { id: c.id, name: c.name || c.phone || 'Contacto' } });
                    setQuery('');
                  }}
                />
              ))}
            </>
          )}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  flexGrow: { flexGrow: 1 },
  listPad: { paddingBottom: 100 },
  top: { paddingHorizontal: 16, paddingBottom: 12, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  pipelineName: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4 },
  chips: { flexDirection: 'row', gap: 8 },
  stage: { borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 8, minWidth: 110, gap: 2 },
  stageTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetMeta: { paddingHorizontal: 12, paddingBottom: 8 },
  sheetLabel: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4 },
  form: { gap: 14, paddingHorizontal: 8 },
  gap: { gap: 6 },
});
