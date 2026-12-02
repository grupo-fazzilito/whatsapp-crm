import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SectionList, StyleSheet, View } from 'react-native';

import { Fab } from '@/components/ui/fab';
import { Segmented } from '@/components/ui/segmented';
import { TaskSheet } from '@/components/task-sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { useNow } from '@/hooks/use-now';
import { ApiError } from '@/lib/api';
import { dueLabel } from '@/lib/format';
import { memberName, PRIORITY_COLORS } from '@/lib/labels';
import { useCancelTask, useDirectory, useTaskDone, useTasks } from '@/lib/queries';
import type { Task } from '@/lib/types';
import { useSession } from '@/providers/session';
import { radius, useTheme } from '@/theme';

function startOfDay(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export default function TasksScreen() {
  const { colors } = useTheme();
  const { user, can } = useSession();
  const now = useNow();
  // Like the web: only admins see the whole team's tasks.
  const isAdmin = can('admin');
  const [mineChoice, setMine] = useState(true);
  const mine = mineChoice || !isAdmin;
  const [status, setStatus] = useState<'open' | 'done'>('open');
  const tasks = useTasks(status, mine);
  const directory = useDirectory();
  const done = useTaskDone();
  const cancel = useCancelTask();
  const [editing, setEditing] = useState<Task | null>(null);
  const [creating, setCreating] = useState(false);

  const sections = useMemo(() => {
    const list = tasks.data ?? [];
    if (status === 'done') return list.length ? [{ title: 'Completadas', data: list }] : [];
    const today = startOfDay(now);
    const tomorrow = today + 86_400_000;
    const groups: Record<string, Task[]> = { Vencidas: [], Hoy: [], Próximas: [], 'Sin fecha': [] };
    for (const t of list) {
      if (!t.due_at) groups['Sin fecha'].push(t);
      else {
        const d = new Date(t.due_at).getTime();
        if (d < today) groups.Vencidas.push(t);
        else if (d < tomorrow) groups.Hoy.push(t);
        else groups['Próximas'].push(t);
      }
    }
    return Object.entries(groups)
      .filter(([, data]) => data.length)
      .map(([title, data]) => ({ title, data }));
  }, [tasks.data, status, now]);

  const fail = (err: unknown) =>
    Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión.');

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <View style={[styles.top, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        {isAdmin ? (
          <Segmented
            value={mine ? 'mine' : 'all'}
            onChange={(v) => setMine(v === 'mine')}
            options={[
              { value: 'mine', label: 'Mías' },
              { value: 'all', label: 'Todo el equipo' },
            ]}
          />
        ) : null}
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'open', label: 'Pendientes' },
            { value: 'done', label: 'Completadas' },
          ]}
        />
      </View>
      {tasks.isPending ? (
        <StateView loading />
      ) : tasks.isError ? (
        <StateView
          icon="cloud-offline-outline"
          title="No pudimos cargar las tareas"
          action={{ title: 'Reintentar', onPress: () => tasks.refetch() }}
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(t) => t.id}
          contentContainerStyle={sections.length ? styles.list : styles.flexGrow}
          refreshControl={
            <RefreshControl
              refreshing={tasks.isRefetching}
              onRefresh={() => void tasks.refetch()}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          renderSectionHeader={({ section }) => (
            <Text
              variant="label"
              color={section.title === 'Vencidas' ? colors.danger : colors.textMuted}
              style={styles.section}>
              {section.title.toUpperCase()} · {section.data.length}
            </Text>
          )}
          renderItem={({ item: t }) => {
            const overdue = status === 'open' && !!t.due_at && new Date(t.due_at).getTime() < now;
            const assignee = directory.data?.members.find((m) => m.user_id === t.assignee_user_id);
            return (
              <Pressable
                onPress={() => (status === 'open' ? setEditing(t) : null)}
                onLongPress={() =>
                  status === 'open' &&
                  Alert.alert(t.title, undefined, [
                    {
                      text: 'Cancelar tarea',
                      style: 'destructive',
                      onPress: () => cancel.mutate(t.id, { onError: fail }),
                    },
                    { text: 'Cerrar', style: 'cancel' },
                  ])
                }
                style={({ pressed }) => [
                  styles.card,
                  { backgroundColor: pressed ? colors.surfaceAlt : colors.surface, borderColor: colors.border },
                ]}>
                <Pressable
                  disabled={status === 'done'}
                  onPress={() => done.mutate({ id: t.id }, { onError: fail })}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Completar: ${t.title}`}>
                  <Ionicons
                    name={status === 'done' ? 'checkmark-circle' : 'ellipse-outline'}
                    size={26}
                    color={status === 'done' ? colors.primary : (PRIORITY_COLORS[t.priority] ?? colors.primary)}
                  />
                </Pressable>
                <View style={styles.flex}>
                  <Text style={status === 'done' ? styles.doneText : undefined}>{t.title}</Text>
                  <View style={styles.meta}>
                    {t.due_at ? (
                      <Text variant="caption" color={overdue ? colors.danger : colors.textMuted}>
                        {overdue ? 'Vencida · ' : ''}
                        {dueLabel(t.due_at)}
                      </Text>
                    ) : null}
                    {!mine && t.assignee_user_id ? (
                      <Text variant="caption" muted>
                        · {t.assignee_user_id === user?.id ? 'Tú' : memberName(assignee)}
                      </Text>
                    ) : null}
                  </View>
                  {t.contact || t.deal ? (
                    <Pressable
                      disabled={!t.conversation_id}
                      onPress={() =>
                        t.conversation_id &&
                        router.push({ pathname: '/conversation/[id]', params: { id: t.conversation_id } })
                      }
                      style={styles.link}>
                      <Ionicons
                        name={t.deal ? 'briefcase-outline' : 'person-outline'}
                        size={13}
                        color={colors.primary}
                      />
                      <Text variant="caption" color={colors.primary} numberOfLines={1}>
                        {[t.contact?.name || t.contact?.phone, t.deal?.title].filter(Boolean).join(' · ')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <StateView
              icon="checkbox-outline"
              title={status === 'open' ? 'Sin tareas pendientes' : 'Aún no hay tareas completadas'}
              message={status === 'open' ? 'Crea una tarea con el botón +.' : undefined}
            />
          }
        />
      )}
      <Fab icon="add" label="Nueva tarea" onPress={() => setCreating(true)} />
      <TaskSheet
        visible={creating || !!editing}
        task={editing}
        onClose={() => (setCreating(false), setEditing(null))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexGrow: { flexGrow: 1 },
  top: { padding: 12, gap: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  list: { padding: 12, paddingBottom: 96, gap: 8 },
  section: { paddingHorizontal: 4, paddingTop: 10, paddingBottom: 4 },
  card: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
  },
  meta: { flexDirection: 'row', gap: 4, marginTop: 2, flexWrap: 'wrap' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  doneText: { textDecorationLine: 'line-through', opacity: 0.7 },
});
