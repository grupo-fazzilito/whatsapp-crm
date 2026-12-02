import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { TaskSheet } from '@/components/task-sheet';
import { Button } from '@/components/ui/button';
import { DateTimeField } from '@/components/ui/datetime-field';
import { Fab } from '@/components/ui/fab';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { api, ApiError } from '@/lib/api';
import { money } from '@/lib/labels';
import {
  contactConversation,
  lostReasons,
  needsDetails,
  pipelineStats,
  REAL_ESTATE_PIPELINE_KEY,
  STAT_INFO,
  useCreatePipeline,
  useCreateRealEstatePipeline,
  useMoveDealStage,
  useOwners,
  usePipelineRows,
  type PipelineStats,
} from '@/lib/pipelines';
import {
  useContactList,
  useDeleteDeal,
  usePipelineDeals,
  usePipelines,
  useSaveDeal,
  useSetDealStatus,
} from '@/lib/queries';
import type { PipelineDeal, PipelineStage } from '@/lib/types';
import { useSession } from '@/providers/session';
import { radius, useTheme } from '@/theme';

type Filter = 'open' | 'won' | 'lost' | 'all';
type Form = {
  id?: string;
  title: string;
  value: string;
  currency: string;
  stageId: string;
  contact: { id: string; name: string } | null;
  ownerId: string | null;
  expectedClose: string;
  notes: string;
  conversationId: string | null;
};
type Closing = { deal: PipelineDeal; status: 'won' | 'lost' };

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'open', label: 'Abiertos' },
  { value: 'won', label: 'Ganados' },
  { value: 'lost', label: 'Perdidos' },
  { value: 'all', label: 'Todos' },
];

const fail = (err: unknown) =>
  Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión.');
const day = (iso: string | null | undefined) =>
  iso
    ? new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
    : '';

function formFrom(d: PipelineDeal, baseCurrency: string): Form {
  return {
    id: d.id,
    title: d.title,
    value: d.value ? String(d.value) : '',
    currency: (d.currency || baseCurrency).toUpperCase(),
    stageId: d.stage_id,
    contact: d.contact ? { id: d.contact.id, name: d.contact.name || d.contact.phone || 'Contacto' } : null,
    ownerId: d.assigned_to,
    expectedClose: d.expected_close_date ? d.expected_close_date.slice(0, 10) : '',
    notes: d.notes ?? '',
    conversationId: d.conversation_id,
  };
}

/** Web "/pipelines": pipelines, analytics, deals by stage, close won/lost, full deal form, settings (admins). */
export default function PipelinesScreen() {
  const { colors } = useTheme();
  const { can, workspace } = useSession();
  const params = useLocalSearchParams<{ deal?: string; new?: string }>();
  const pipelines = usePipelines();
  const rows = usePipelineRows();
  const [chosen, setChosen] = useState<string | null>(null);
  const pipelineId = chosen ?? pipelines.data?.pipelines[0]?.id ?? null;
  const deals = usePipelineDeals(pipelineId);
  const [filter, setFilter] = useState<Filter>('open');
  const [stageChoice, setStage] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [open, setOpen] = useState<PipelineDeal | null>(null);
  const [closing, setClosing] = useState<Closing | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [taskFor, setTaskFor] = useState<PipelineDeal | null>(null);
  const [pendingDeal, setPendingDeal] = useState<string | null>(null);
  const remove = useDeleteDeal();
  const createPipeline = useCreatePipeline();
  const realEstate = useCreateRealEstatePipeline();
  const seeded = useRef(false);
  const admin = can('admin');
  const baseCurrency = (workspace?.currency || 'PEN').toUpperCase();

  // Like the web: an admin with no pipeline gets the default one.
  useEffect(() => {
    if (!admin || seeded.current || !pipelines.data || pipelines.data.pipelines.length) return;
    seeded.current = true;
    createPipeline.mutate('Embudo de ventas', { onSuccess: ({ pipeline }) => setChosen(pipeline.id) });
  }, [admin, pipelines.data, createPipeline]);

  // "Crear otro embudo" from the settings screen (?new=<unique>).
  const [newParam, setNewParam] = useState<string | null>(null);
  if (params.new && params.new !== newParam) {
    setNewParam(params.new);
    setCreating(true);
  }

  // ?deal=<id> (links, notifications): switch to its pipeline, then open it.
  const [dealParam, setDealParam] = useState<string | null>(null);
  const [awaitForm, setAwaitForm] = useState<string | null>(null);
  if (params.deal && params.deal !== dealParam) {
    setDealParam(params.deal);
    setPendingDeal(params.deal);
  }
  const linked = useQuery({
    queryKey: ['deal-link', pendingDeal],
    queryFn: async () => {
      try {
        return (await api<{ deal: { id: string; pipeline_id: string; status: string } }>(`/api/deals/${pendingDeal}`))
          .deal;
      } catch (e) {
        Alert.alert('No encontramos ese negocio');
        throw e;
      }
    },
    enabled: !!pendingDeal,
    retry: false,
  });
  if (pendingDeal && linked.data?.id === pendingDeal) {
    setChosen(linked.data.pipeline_id);
    setStage(null);
    if (linked.data.status !== 'open') setFilter('all');
    setAwaitForm(pendingDeal);
    setPendingDeal(null);
  } else if (pendingDeal && linked.isError) setPendingDeal(null);

  const all = deals.data ?? [];
  const target = awaitForm ? all.find((x) => x.id === awaitForm) : undefined;
  if (target) {
    setAwaitForm(null);
    setForm(formFrom(target, baseCurrency));
  }

  if (pipelines.isPending) return <StateView loading />;
  if (pipelines.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No pudimos cargar los embudos"
        action={{ title: 'Reintentar', onPress: () => pipelines.refetch() }}
      />
    );

  const createSheet = (
    <Sheet
      visible={creating}
      onClose={() => setCreating(false)}
      title="Nuevo embudo"
      footer={
        <Button
          title="Crear embudo"
          onPress={() =>
            createPipeline.mutate(newName.trim(), {
              onSuccess: ({ pipeline }) => {
                setCreating(false);
                setNewName('');
                setChosen(pipeline.id);
                setStage(null);
              },
              onError: () => Alert.alert('No se pudo crear el embudo'),
            })
          }
          disabled={!newName.trim()}
          loading={createPipeline.isPending}
        />
      }>
      <View style={styles.form}>
        <TextField
          label="Nombre del embudo"
          value={newName}
          onChangeText={setNewName}
          placeholder="Ej. Ventas corporativas"
          maxLength={200}
          autoFocus
        />
        <Text variant="caption" muted>
          Se crearán las etapas predeterminadas (Nuevo lead → Ganado).
        </Text>
      </View>
    </Sheet>
  );

  if (!pipelineId)
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <StateView
          icon="git-branch-outline"
          title="Aún no hay embudos"
          message="Crea un embudo para empezar a seguir tus negocios."
          action={admin ? { title: 'Crear embudo', onPress: () => setCreating(true) } : undefined}
        />
        {createSheet}
      </View>
    );

  const pipeline = pipelines.data.pipelines.find((p) => p.id === pipelineId);
  const stages = pipelines.data.stages
    .filter((s) => s.pipeline_id === pipelineId)
    .sort((a, b) => a.position - b.position);
  const stageId = stageChoice && stages.some((s) => s.id === stageChoice) ? stageChoice : null;
  const filtered = filter === 'all' ? all : all.filter((d) => d.status === filter);
  const list = stageId ? filtered.filter((d) => d.stage_id === stageId) : filtered;
  const stageOf = (id: string) => stages.find((s) => s.id === id);
  const count = (f: Filter) => (f === 'all' ? all.length : all.filter((d) => d.status === f).length);
  const stats = pipelineStats(
    all,
    stages.map((s) => s.id),
    new Date(),
  );
  const showRealEstate =
    admin &&
    workspace?.industry === 'real_estate' &&
    !(rows.data ?? []).some((p) => p.key === REAL_ESTATE_PIPELINE_KEY);

  function newDeal(stage?: string) {
    const target = stage ?? stageId ?? stages[0]?.id;
    if (!target) return;
    setForm({
      title: '',
      value: '',
      currency: baseCurrency,
      stageId: target,
      contact: null,
      ownerId: null,
      expectedClose: '',
      notes: '',
      conversationId: null,
    });
  }

  function createRealEstate() {
    realEstate.mutate(undefined, {
      onSuccess: ({ pipelineId: id, created }) => {
        setPicker(false);
        setChosen(id);
        setStage(null);
        Alert.alert(created ? 'Embudo inmobiliario listo' : 'Ya tienes el embudo inmobiliario');
      },
      onError: () => Alert.alert('No se pudo crear el embudo inmobiliario'),
    });
  }

  function confirmDelete(d: PipelineDeal) {
    Alert.alert('¿Eliminar este negocio?', `Se borrará «${d.title}». No se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () =>
          remove.mutate(d.id, {
            onSuccess: () => (setOpen(null), setForm(null)),
            onError: () => Alert.alert('No se pudo eliminar el negocio'),
          }),
      },
    ]);
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <FlatList
        data={list}
        keyExtractor={(d) => d.id}
        ListHeaderComponent={
          <View style={[styles.top, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
            <Pressable
              onPress={() => setPicker(true)}
              accessibilityRole="button"
              accessibilityLabel={`Embudo ${pipeline?.name}, cambiar o administrar`}
              style={styles.pipelineName}>
              <Text variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
                {pipeline?.name ?? 'Selecciona un embudo'}
              </Text>
              <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
            </Pressable>
            <Stats stats={stats} currency={all[0]?.currency || baseCurrency} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {FILTERS.map((f) => (
                <Chip
                  key={f.value}
                  label={`${f.label} · ${count(f.value)}`}
                  active={filter === f.value}
                  onPress={() => setFilter(f.value)}
                />
              ))}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <StageChip
                label="Todas las etapas"
                count={filtered.length}
                active={!stageId}
                onPress={() => setStage(null)}
              />
              {stages.map((s) => {
                const inStage = filtered.filter((d) => d.stage_id === s.id);
                return (
                  <StageChip
                    key={s.id}
                    label={s.name}
                    color={s.color}
                    count={inStage.length}
                    total={money(
                      inStage.reduce((n, d) => n + Number(d.value || 0), 0),
                      inStage[0]?.currency || baseCurrency,
                    )}
                    active={s.id === stageId}
                    onPress={() => setStage(s.id)}
                  />
                );
              })}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => (
          <DealRow
            deal={item}
            stage={stageOf(item.stage_id)}
            onPress={() => setOpen(item)}
            onWon={() => setClosing({ deal: item, status: 'won' })}
            onLost={() => setClosing({ deal: item, status: 'lost' })}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={deals.isRefetching}
            onRefresh={() => void (deals.refetch(), pipelines.refetch())}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={styles.listPad}
        ListEmptyComponent={
          deals.isPending ? (
            <StateView loading />
          ) : (
            <View style={styles.empty}>
              <StateView
                icon="briefcase-outline"
                title={stageId ? 'Suelta un negocio aquí' : 'Sin negocios'}
                message="Crea uno con + o desde la ficha de un contacto."
              />
            </View>
          )
        }
      />

      {stages.length ? <Fab icon="add" label="Agregar negocio" onPress={() => newDeal()} /> : null}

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
        {admin ? (
          <>
            <SheetOption
              label="Administrar embudo"
              icon={<Ionicons name="settings-outline" size={20} color={colors.textMuted} />}
              onPress={() => {
                setPicker(false);
                router.push({ pathname: '/pipeline/[id]', params: { id: pipelineId } });
              }}
            />
            <SheetOption
              label="Nuevo embudo"
              icon={<Ionicons name="add-circle-outline" size={20} color={colors.primary} />}
              onPress={() => {
                setPicker(false);
                setCreating(true);
              }}
            />
            {showRealEstate ? (
              <SheetOption
                label={realEstate.isPending ? 'Creando…' : 'Crear embudo inmobiliario'}
                description="Etapas: Nuevo lead, Calificado, Visita agendada, Visitó, Negociación / Oferta, Separación y Cierre ganado, con motivos de pérdida inmobiliarios."
                icon={<Ionicons name="home-outline" size={20} color={colors.primary} />}
                onPress={createRealEstate}
              />
            ) : null}
          </>
        ) : null}
      </Sheet>

      {createSheet}

      <DealSheet
        deal={open}
        stages={stages}
        onClose={() => setOpen(null)}
        onEdit={(d) => {
          setOpen(null);
          setForm(formFrom(d, baseCurrency));
        }}
        onClose2={(d, status) => {
          setOpen(null);
          setClosing({ deal: d, status });
        }}
        onTask={(d) => {
          setOpen(null);
          setTaskFor(d);
        }}
        onDelete={confirmDelete}
      />

      <CloseSheet closing={closing} reasons={lostReasons(workspace?.settings)} onClose={() => setClosing(null)} />

      <DealForm
        form={form}
        setForm={setForm}
        stages={stages}
        pipelineId={pipelineId}
        baseCurrency={baseCurrency}
        onDelete={() => {
          const d = all.find((x) => x.id === form?.id);
          if (d) confirmDelete(d);
        }}
        onDone={() => setForm(null)}
      />

      <TaskSheet
        visible={!!taskFor}
        onClose={() => setTaskFor(null)}
        contactId={taskFor?.contact_id ?? undefined}
        conversationId={taskFor?.conversation_id ?? undefined}
        dealId={taskFor?.id}
        defaultTitle={taskFor ? `Seguimiento: ${taskFor.title}` : undefined}
      />
    </View>
  );
}

function Stats({ stats, currency }: { stats: PipelineStats; currency: string }) {
  const { colors } = useTheme();
  const keys: (keyof PipelineStats)[] = ['totalDeals', 'pipelineValue', 'avgDeal', 'weighted', 'wonMonth', 'lostMonth'];
  const show = (k: keyof PipelineStats) =>
    k === 'pipelineValue' || k === 'avgDeal' || k === 'weighted' ? money(stats[k], currency) : String(stats[k]);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {keys.map((k) => (
        <Pressable
          key={k}
          onPress={() => Alert.alert(STAT_INFO[k].label, STAT_INFO[k].tip)}
          accessibilityRole="button"
          accessibilityLabel={`${STAT_INFO[k].label}: ${show(k)}. Cómo se calcula`}
          style={[styles.stat, { borderColor: colors.border, backgroundColor: colors.background }]}>
          <View style={styles.statTop}>
            <Text variant="caption" muted numberOfLines={1}>
              {STAT_INFO[k].label}
            </Text>
            <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} />
          </View>
          <Text variant="bodyStrong">{show(k)}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.chip,
        {
          borderColor: active ? colors.primary : colors.border,
          backgroundColor: active ? `${colors.primary}1f` : 'transparent',
        },
      ]}>
      <Text variant="label" color={active ? colors.text : colors.textMuted}>
        {label}
      </Text>
    </Pressable>
  );
}

function StageChip({
  label,
  color,
  count,
  total,
  active,
  onPress,
}: {
  label: string;
  color?: string | null;
  count: number;
  total?: string;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const tint = color || colors.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.stage,
        { borderColor: active ? tint : colors.border, backgroundColor: active ? `${tint}1f` : 'transparent' },
      ]}>
      <View style={styles.stageTop}>
        {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
        <Text variant="label" color={active ? colors.text : colors.textMuted} numberOfLines={1}>
          {label} · {count}
        </Text>
      </View>
      {total ? (
        <Text variant="caption" muted>
          {total}
        </Text>
      ) : null}
    </Pressable>
  );
}

function DealRow({
  deal: d,
  stage,
  onPress,
  onWon,
  onLost,
}: {
  deal: PipelineDeal;
  stage?: PipelineStage;
  onPress: () => void;
  onWon: () => void;
  onLost: () => void;
}) {
  const { colors } = useTheme();
  const who = d.contact?.name || d.contact?.phone || 'Sin contacto';
  const owner = d.assignee?.full_name || d.assignee?.email;
  const meta = [who, stage?.name, d.expected_close_date ? `Cierre ${day(d.expected_close_date)}` : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${d.title}, ${money(d.value, d.currency)}. Abrir negocio`}
      style={({ pressed }) => [
        styles.row,
        {
          borderBottomColor: colors.border,
          backgroundColor: pressed ? colors.surfaceAlt : 'transparent',
          opacity: d.status === 'lost' ? 0.8 : 1,
        },
      ]}>
      <View style={[styles.bar, { backgroundColor: stage?.color || colors.primary }]} />
      <View style={[styles.flex, styles.rowBody]}>
        <View style={styles.titleRow}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
            {d.title}
          </Text>
          {d.status !== 'open' ? (
            <View
              style={[
                styles.badge,
                { backgroundColor: d.status === 'won' ? `${colors.primary}22` : `${colors.danger}22` },
              ]}>
              <Ionicons
                name={d.status === 'won' ? 'checkmark' : 'close'}
                size={12}
                color={d.status === 'won' ? colors.primary : colors.danger}
              />
              <Text variant="caption" color={d.status === 'won' ? colors.primary : colors.danger}>
                {d.status === 'won' ? 'Ganado' : 'Perdido'}
              </Text>
            </View>
          ) : null}
        </View>
        <Text variant="caption" muted numberOfLines={1}>
          {meta}
        </Text>
        {d.status === 'lost' && d.lost_reason ? (
          <Text variant="caption" muted numberOfLines={1}>
            Motivo: {d.lost_reason}
          </Text>
        ) : null}
        {owner ? (
          <Text variant="caption" muted numberOfLines={1}>
            Responsable: {owner}
          </Text>
        ) : null}
      </View>
      <View style={styles.right}>
        <Text variant="bodyStrong">{money(d.value, d.currency)}</Text>
        {d.status === 'open' ? (
          <View style={styles.quick}>
            <Pressable
              onPress={onWon}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Marcar ${d.title} como ganado`}>
              <Ionicons name="thumbs-up-outline" size={20} color={colors.primary} />
            </Pressable>
            <Pressable
              onPress={onLost}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Marcar ${d.title} como perdido`}>
              <Ionicons name="thumbs-down-outline" size={20} color={colors.danger} />
            </Pressable>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function DealSheet({
  deal,
  stages,
  onClose,
  onEdit,
  onClose2,
  onTask,
  onDelete,
}: {
  deal: PipelineDeal | null;
  stages: PipelineStage[];
  onClose: () => void;
  onEdit: (d: PipelineDeal) => void;
  onClose2: (d: PipelineDeal, status: 'won' | 'lost') => void;
  onTask: (d: PipelineDeal) => void;
  onDelete: (d: PipelineDeal) => void;
}) {
  const { colors } = useTheme();
  const move = useMoveDealStage();
  const setStatus = useSetDealStatus();
  if (!deal) return null;

  async function openChat(d: PipelineDeal) {
    const id = d.conversation_id || (d.contact_id ? await contactConversation(d.contact_id) : null);
    if (!id) return Alert.alert('Este contacto aún no tiene conversación');
    onClose();
    router.push({ pathname: '/conversation/[id]', params: { id } });
  }

  const closedAt = deal.status === 'won' ? deal.won_at : deal.status === 'lost' ? deal.lost_at : null;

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
              onPress={() =>
                s.id !== deal.stage_id &&
                move.mutate(
                  { id: deal.id, stageId: s.id },
                  { onSuccess: onClose, onError: () => Alert.alert('No se pudo mover el negocio') },
                )
              }
            />
          ))}
          <Text variant="label" muted style={styles.sheetLabel}>
            Estado
          </Text>
          <SheetOption
            label="Marcar ganado"
            icon={<Ionicons name="trophy-outline" size={20} color={colors.primary} />}
            onPress={() => onClose2(deal, 'won')}
          />
          <SheetOption
            label="Marcar perdido"
            icon={<Ionicons name="close-circle-outline" size={20} color={colors.warning} />}
            onPress={() => onClose2(deal, 'lost')}
          />
        </>
      ) : (
        <>
          <View style={styles.closed}>
            <Text variant="bodyStrong" color={deal.status === 'won' ? colors.primary : colors.danger}>
              {deal.status === 'won' ? 'Ganado' : 'Perdido'}
              {closedAt ? ` · ${day(closedAt)}` : ''}
            </Text>
            {deal.status === 'lost' && deal.lost_reason ? <Text muted>Motivo: {deal.lost_reason}</Text> : null}
            {deal.close_note ? <Text muted>{deal.close_note}</Text> : null}
          </View>
          <SheetOption
            label="Reabrir negocio"
            icon={<Ionicons name="refresh-outline" size={20} color={colors.primary} />}
            onPress={() =>
              setStatus.mutate(
                { id: deal.id, status: 'open' },
                {
                  onSuccess: () => (onClose(), Alert.alert('Negocio reabierto')),
                  onError: () => Alert.alert('No se pudo cambiar el estado del negocio'),
                },
              )
            }
          />
        </>
      )}
      <SheetOption
        label="Editar negocio"
        icon={<Ionicons name="create-outline" size={20} color={colors.textMuted} />}
        onPress={() => onEdit(deal)}
      />
      <SheetOption
        label="Crear tarea"
        icon={<Ionicons name="checkbox-outline" size={20} color={colors.textMuted} />}
        onPress={() => onTask(deal)}
      />
      {deal.contact_id ? (
        <>
          <SheetOption
            label="Abrir conversación"
            icon={<Ionicons name="chatbubble-outline" size={20} color={colors.textMuted} />}
            onPress={() => void openChat(deal)}
          />
          <SheetOption
            label="Ver contacto"
            icon={<Ionicons name="person-outline" size={20} color={colors.textMuted} />}
            onPress={() => {
              onClose();
              router.push({ pathname: '/contact/[id]', params: { id: deal.contact_id! } });
            }}
          />
        </>
      ) : null}
      <SheetOption
        label="Eliminar negocio"
        danger
        icon={<Ionicons name="trash-outline" size={20} color={colors.danger} />}
        onPress={() => onDelete(deal)}
      />
    </Sheet>
  );
}

/** Web CloseDealDialog: won or lost, reason (lost), note (required for «Otro»). */
function CloseSheet({
  closing,
  reasons,
  onClose,
}: {
  closing: Closing | null;
  reasons: string[];
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const setStatus = useSetDealStatus();
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [lastKey, setLastKey] = useState<string | null>(null);
  const key = closing ? `${closing.deal.id}:${closing.status}` : null;
  if (key !== lastKey) {
    setLastKey(key);
    setReason(null);
    setNote('');
  }
  if (!closing) return null;
  const lost = closing.status === 'lost';
  const detailsRequired = lost && needsDetails(reason);
  const ready = (!lost || !!reason) && (!detailsRequired || !!note.trim());

  function submit() {
    if (!closing) return;
    setStatus.mutate(
      {
        id: closing.deal.id,
        status: closing.status,
        reason: lost ? (reason ?? undefined) : undefined,
        note: note.trim() || undefined,
      },
      {
        onSuccess: () => {
          onClose();
          Alert.alert(lost ? 'Negocio marcado como perdido' : '¡Negocio ganado!');
        },
        onError: () => Alert.alert('No se pudo cambiar el estado del negocio'),
      },
    );
  }

  return (
    <Sheet
      visible
      onClose={onClose}
      title={lost ? 'Marcar como perdido' : '¡Negocio ganado!'}
      footer={
        <Button
          title={lost ? 'Marcar perdido' : 'Marcar ganado'}
          variant={lost ? 'danger' : 'primary'}
          onPress={submit}
          disabled={!ready}
          loading={setStatus.isPending}
        />
      }>
      <View style={styles.form}>
        <Text muted>{closing.deal.title}</Text>
        {lost ? (
          <View style={styles.gap}>
            <Text variant="label" muted>
              ¿Por qué se perdió?
            </Text>
            <View style={styles.wrap}>
              {reasons.map((r) => (
                <Pressable
                  key={r}
                  onPress={() => setReason(r)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: reason === r }}
                  style={[
                    styles.chip,
                    {
                      borderColor: reason === r ? colors.danger : colors.border,
                      backgroundColor: reason === r ? `${colors.danger}1f` : 'transparent',
                    },
                  ]}>
                  <Text variant="label">{r}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        <TextField
          label={detailsRequired ? 'Cuéntanos el motivo' : 'Comentario (opcional)'}
          value={note}
          onChangeText={setNote}
          placeholder={lost ? 'Detalles que ayuden a mejorar' : 'Ej. Pagó el 50% de adelanto'}
          maxLength={2000}
          multiline
          style={styles.multiline}
        />
      </View>
    </Sheet>
  );
}

function DealForm({
  form,
  setForm,
  stages,
  pipelineId,
  baseCurrency,
  onDelete,
  onDone,
}: {
  form: Form | null;
  setForm: (f: Form | null) => void;
  stages: PipelineStage[];
  pipelineId: string;
  baseCurrency: string;
  onDelete: () => void;
  onDone: () => void;
}) {
  const { colors } = useTheme();
  const save = useSaveDeal();
  const owners = useOwners();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const search = useDeferredValue(query.trim());
  const found = useContactList(search);
  if (!form) return null;
  const results = search ? (found.data?.pages[0]?.contacts ?? []).slice(0, 5) : [];
  const value = Number(form.value.replace(',', '.'));
  const currencies = [...new Set([baseCurrency, form.currency, 'USD', 'EUR'])];
  const valid = !!form.title.trim() && !!form.contact && !!form.stageId && (!form.value.trim() || value >= 0);

  async function submit() {
    if (!form || !form.contact) return;
    setBusy(true);
    const conversationId = form.id ? undefined : await contactConversation(form.contact.id);
    setBusy(false);
    save.mutate(
      {
        id: form.id,
        pipeline_id: pipelineId,
        stage_id: form.stageId,
        title: form.title.trim(),
        value: form.value.trim() && Number.isFinite(value) ? Math.round(value * 100) / 100 : 0,
        currency: form.currency,
        contact_id: form.contact.id,
        assigned_to: form.ownerId,
        notes: form.notes.trim() || null,
        expected_close_date: form.expectedClose || null,
        ...(form.id ? {} : { conversation_id: conversationId ?? null }),
      },
      {
        onSuccess: () => {
          Alert.alert(form.id ? 'Negocio actualizado' : 'Negocio creado');
          onDone();
        },
        onError: fail,
      },
    );
  }

  const chip = (active: boolean) => [
    styles.chip,
    {
      borderColor: active ? colors.primary : colors.border,
      backgroundColor: active ? `${colors.primary}1f` : 'transparent',
    },
  ];

  return (
    <Sheet
      visible
      onClose={() => setForm(null)}
      title={form.id ? 'Editar negocio' : 'Nuevo negocio'}
      footer={
        <Button
          title={form.id ? 'Guardar cambios' : 'Crear negocio'}
          onPress={() => void submit()}
          disabled={!valid}
          loading={save.isPending || busy}
        />
      }>
      <View style={styles.form}>
        <TextField
          label="Título"
          value={form.title}
          onChangeText={(v) => setForm({ ...form, title: v })}
          placeholder="Nombre del negocio"
          maxLength={200}
        />
        <View style={styles.gap}>
          <Text variant="label" muted>
            Contacto
          </Text>
          {form.contact ? (
            <SheetOption label={form.contact.name} selected onPress={() => setForm({ ...form, contact: null })} />
          ) : (
            <>
              <TextField
                label="Selecciona un contacto"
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
        <TextField
          label={`Valor (${form.currency})`}
          value={form.value}
          onChangeText={(v) => setForm({ ...form, value: v })}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
        <View style={styles.gap}>
          <Text variant="label" muted>
            Moneda
          </Text>
          <View style={styles.wrap}>
            {currencies.map((c) => (
              <Pressable
                key={c}
                onPress={() => setForm({ ...form, currency: c })}
                accessibilityRole="radio"
                accessibilityState={{ selected: form.currency === c }}
                style={chip(form.currency === c)}>
                <Text variant="label">{c}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <DateTimeField
          label="Cierre estimado"
          mode="date"
          value={form.expectedClose}
          onChange={(v) => setForm({ ...form, expectedClose: v })}
        />
        {form.expectedClose ? (
          <Button title="Quitar fecha" variant="ghost" onPress={() => setForm({ ...form, expectedClose: '' })} />
        ) : null}
        <View style={styles.gap}>
          <Text variant="label" muted>
            Etapa
          </Text>
          <View style={styles.wrap}>
            {stages.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => setForm({ ...form, stageId: s.id })}
                accessibilityRole="radio"
                accessibilityState={{ selected: form.stageId === s.id }}
                style={chip(form.stageId === s.id)}>
                <View style={[styles.dot, { backgroundColor: s.color || colors.primary }]} />
                <Text variant="label">{s.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={styles.gap}>
          <Text variant="label" muted>
            Responsable
          </Text>
          <View style={styles.wrap}>
            <Pressable
              onPress={() => setForm({ ...form, ownerId: null })}
              accessibilityRole="radio"
              accessibilityState={{ selected: !form.ownerId }}
              style={chip(!form.ownerId)}>
              <Text variant="label">Sin asignar</Text>
            </Pressable>
            {(owners.data ?? []).map((p) => (
              <Pressable
                key={p.id}
                onPress={() => setForm({ ...form, ownerId: p.id })}
                accessibilityRole="radio"
                accessibilityState={{ selected: form.ownerId === p.id }}
                style={chip(form.ownerId === p.id)}>
                <Text variant="label">{p.full_name || p.email || 'Miembro'}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <TextField
          label="Notas"
          value={form.notes}
          onChangeText={(v) => setForm({ ...form, notes: v })}
          placeholder="Agrega notas…"
          maxLength={5000}
          multiline
          style={styles.multiline}
        />
        {form.id ? <Button title="Eliminar negocio" variant="danger" onPress={onDelete} /> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  listPad: { paddingBottom: 100, flexGrow: 1 },
  empty: { flex: 1, minHeight: 260 },
  top: { paddingHorizontal: 16, paddingBottom: 12, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  pipelineName: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 8 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  stat: { borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 8, minWidth: 120, gap: 2 },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stage: { borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 8, minWidth: 110, gap: 2 },
  stageTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  row: { flexDirection: 'row', alignItems: 'stretch', borderBottomWidth: StyleSheet.hairlineWidth },
  bar: { width: 4 },
  rowBody: { paddingLeft: 12, paddingVertical: 12, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: radius.pill, paddingHorizontal: 6 },
  right: { alignItems: 'flex-end', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  quick: { flexDirection: 'row', gap: 14 },
  sheetMeta: { paddingHorizontal: 12, paddingBottom: 8 },
  sheetLabel: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4 },
  closed: { paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  form: { gap: 14, paddingHorizontal: 8 },
  gap: { gap: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
});
