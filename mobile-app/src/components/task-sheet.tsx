import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ApiError } from '@/lib/api';
import { dueLabel } from '@/lib/format';
import { PRIORITY_ORDER } from '@/lib/inbox/priority';
import { memberName, PRIORITY_COLORS, PRIORITY_LABELS } from '@/lib/labels';
import { useDirectory, useSaveTask, type TaskInput } from '@/lib/queries';
import type { Task } from '@/lib/types';
import { useSession } from '@/providers/session';

import { Button } from './ui/button';
import { Sheet, SheetOption } from './ui/sheet';
import { Text } from './ui/text';
import { TextField } from './ui/text-field';

const DUE: { label: string; days: number | null }[] = [
  { label: 'Sin fecha', days: null },
  { label: 'Hoy', days: 0 },
  { label: 'Mañana', days: 1 },
  { label: 'En 3 días', days: 3 },
  { label: 'En 1 semana', days: 7 },
];

function dueAt(days: number | null): string | null {
  if (days === null) return null;
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(18, 0, 0, 0);
  return d.toISOString();
}

type Form = {
  title: string;
  description: string;
  due: string | null;
  priority: Task['priority'];
  assignee: string | null;
};

/** Create or edit a task (title, notes, due date, priority, who does it). */
export function TaskSheet({
  visible,
  onClose,
  task,
  contactId,
  dealId,
  conversationId,
  defaultTitle,
}: {
  visible: boolean;
  onClose: () => void;
  task?: Task | null;
  contactId?: string;
  /** New task linked to a deal (from Embudos), like the web's deal form. */
  dealId?: string;
  conversationId?: string;
  defaultTitle?: string;
}) {
  const { user } = useSession();
  const directory = useDirectory();
  const save = useSaveTask();
  const initial = (): Form => ({
    title: task?.title ?? defaultTitle ?? '',
    description: task?.description ?? '',
    due: task?.due_at ?? dueAt(1),
    priority: task?.priority ?? 'normal',
    assignee: task ? task.assignee_user_id : (user?.id ?? null),
  });
  const [form, setForm] = useState<Form>(initial);
  const [lastKey, setLastKey] = useState<string | null>(null);
  // Reset the form each time the sheet opens for another task.
  const key = visible ? (task?.id ?? 'new') : null;
  if (key !== lastKey) {
    setLastKey(key);
    if (key) setForm(initial());
  }

  function submit() {
    const body: TaskInput & { id?: string } = {
      id: task?.id,
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      due_at: form.due,
      priority: form.priority,
      assignee_user_id: form.assignee,
      contact_id: task ? undefined : contactId,
      deal_id: task ? undefined : dealId,
      conversation_id: task ? undefined : conversationId,
    };
    save.mutate(body, {
      onSuccess: onClose,
      onError: (err) =>
        Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión.'),
    });
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={task ? 'Editar tarea' : 'Nueva tarea'}
      footer={<Button title="Guardar" onPress={submit} disabled={!form.title.trim()} loading={save.isPending} />}>
      <View style={styles.form}>
        <TextField
          label="Tarea"
          value={form.title}
          onChangeText={(v) => setForm({ ...form, title: v })}
          placeholder="Ej.: Llamar para confirmar el pedido"
          maxLength={300}
        />
        <TextField
          label="Detalle (opcional)"
          value={form.description}
          onChangeText={(v) => setForm({ ...form, description: v })}
          multiline
          style={styles.multiline}
        />
        <View>
          <Text variant="label" muted>
            Vence{form.due ? ` · ${dueLabel(form.due)}` : ''}
          </Text>
          {DUE.map((o) => (
            <SheetOption
              key={o.label}
              label={o.label}
              selected={
                o.days === null ? form.due === null : !!form.due && dueLabel(form.due) === dueLabel(dueAt(o.days)!)
              }
              onPress={() => setForm({ ...form, due: dueAt(o.days) })}
            />
          ))}
        </View>
        <View>
          <Text variant="label" muted>
            Prioridad
          </Text>
          {PRIORITY_ORDER.map((p) => (
            <SheetOption
              key={p}
              label={PRIORITY_LABELS[p]}
              icon={<View style={[styles.dot, { backgroundColor: PRIORITY_COLORS[p] }]} />}
              selected={form.priority === p}
              onPress={() => setForm({ ...form, priority: p })}
            />
          ))}
        </View>
        <View>
          <Text variant="label" muted>
            Responsable
          </Text>
          <SheetOption
            label="Sin responsable"
            selected={!form.assignee}
            onPress={() => setForm({ ...form, assignee: null })}
          />
          {(directory.data?.members ?? []).map((m) => (
            <SheetOption
              key={m.user_id}
              label={m.user_id === user?.id ? `${memberName(m)} (tú)` : memberName(m)}
              selected={form.assignee === m.user_id}
              onPress={() => setForm({ ...form, assignee: m.user_id })}
            />
          ))}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14, paddingHorizontal: 8 },
  multiline: { minHeight: 70, textAlignVertical: 'top' },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
