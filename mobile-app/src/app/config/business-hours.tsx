import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { PickerRow } from '@/components/picker-row';
import { Button } from '@/components/ui/button';
import { DateTimeField } from '@/components/ui/datetime-field';
import { Section } from '@/components/ui/section';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import { useHours, usePatchWorkspace, useSaveHours, type DayHours } from '@/lib/settings-queries';
import type { DateException } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_ES: Record<string, string> = {
  Monday: 'Lunes',
  Tuesday: 'Martes',
  Wednesday: 'Miércoles',
  Thursday: 'Jueves',
  Friday: 'Viernes',
  Saturday: 'Sábado',
  Sunday: 'Domingo',
};
const DURATIONS = [15, 30, 45, 60, 90, 120];
const STEPS = [15, 30, 60];

type Row = {
  day_name: string;
  opening_time: string;
  closing_time: string;
  is_closed: boolean;
  has_break: boolean;
  break_start: string;
  break_end: string;
};

const defaultDay = (day: string): Row => ({
  day_name: day,
  opening_time: '09:00',
  closing_time: '18:00',
  is_closed: day === 'Sunday',
  has_break: false,
  break_start: '14:00',
  break_end: '15:00',
});

function toRows(data: DayHours[]): Row[] {
  if (!data.length) return DAYS.map(defaultDay);
  return DAYS.map((day) => {
    const r = data.find((x) => x.day_name === day);
    if (!r) return defaultDay(day);
    return {
      day_name: day,
      opening_time: r.opening_time?.slice(0, 5) || '09:00',
      closing_time: r.closing_time?.slice(0, 5) || '18:00',
      is_closed: !!r.is_closed,
      has_break: !!(r.break_start && r.break_end),
      break_start: r.break_start?.slice(0, 5) || '14:00',
      break_end: r.break_end?.slice(0, 5) || '15:00',
    };
  });
}

const fail = (err: unknown) =>
  Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión.');

/** Web Configuración del negocio › Horarios. */
export default function BusinessHoursScreen() {
  const { colors } = useTheme();
  const { workspace, modules, refresh } = useSession();
  const hours = useHours();
  const save = useSaveHours();
  const [edited, setEdited] = useState<Row[] | null>(null);

  if (hours.isPending) return <StateView loading />;
  if (hours.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No pudimos cargar el horario"
        action={{ title: 'Reintentar', onPress: () => hours.refetch() }}
      />
    );

  const rows = edited ?? toRows(hours.data);
  const update = (i: number, p: Partial<Row>) => setEdited(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));

  function submit() {
    for (const r of rows) {
      if (r.is_closed) continue;
      if (r.closing_time <= r.opening_time)
        return Alert.alert(`${DAY_ES[r.day_name]}: la hora de cierre debe ser posterior a la de apertura.`);
      if (
        r.has_break &&
        (r.break_end <= r.break_start || r.break_start <= r.opening_time || r.break_end >= r.closing_time)
      )
        return Alert.alert(`${DAY_ES[r.day_name]}: el descanso debe quedar dentro del horario.`);
    }
    save.mutate(
      rows.map((r) => ({
        day_name: r.day_name,
        opening_time: r.opening_time,
        closing_time: r.closing_time,
        is_closed: r.is_closed,
        break_start: r.has_break ? r.break_start : null,
        break_end: r.has_break ? r.break_end : null,
      })),
      {
        onSuccess: () => {
          setEdited(null);
          Alert.alert('Cambios guardados');
        },
        onError: fail,
      },
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled">
      <Section title="Horario de atención">
        <Text variant="caption" muted style={styles.inner}>
          Horario semanal en la zona horaria del negocio ({workspace?.timezone || 'UTC'}).
        </Text>
        {rows.map((r, i) => (
          <View
            key={r.day_name}
            style={[
              styles.day,
              i < rows.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
            ]}>
            <View style={styles.line}>
              <Text variant="label" style={styles.flex}>
                {DAY_ES[r.day_name]}
              </Text>
              <Text variant="caption" muted>
                {r.is_closed ? 'Cerrado' : 'Abierto'}
              </Text>
              <Switch
                value={!r.is_closed}
                onValueChange={(v) => update(i, { is_closed: !v })}
                trackColor={{ true: colors.primary }}
                accessibilityLabel={`Abierto el ${DAY_ES[r.day_name]}`}
              />
            </View>
            {!r.is_closed ? (
              <>
                <View style={styles.times}>
                  <DateTimeField
                    label="Abre"
                    mode="time"
                    value={r.opening_time}
                    onChange={(v) => update(i, { opening_time: v })}
                  />
                  <DateTimeField
                    label="Cierra"
                    mode="time"
                    value={r.closing_time}
                    onChange={(v) => update(i, { closing_time: v })}
                  />
                </View>
                <View style={styles.line}>
                  <Text variant="caption" muted style={styles.flex}>
                    Descanso
                  </Text>
                  <Switch
                    value={r.has_break}
                    onValueChange={(v) => update(i, { has_break: v })}
                    trackColor={{ true: colors.primary }}
                    accessibilityLabel={`Descanso el ${DAY_ES[r.day_name]}`}
                  />
                </View>
                {r.has_break ? (
                  <View style={styles.times}>
                    <DateTimeField
                      label="Inicio del descanso"
                      mode="time"
                      value={r.break_start}
                      onChange={(v) => update(i, { break_start: v })}
                    />
                    <DateTimeField
                      label="Fin del descanso"
                      mode="time"
                      value={r.break_end}
                      onChange={(v) => update(i, { break_end: v })}
                    />
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        ))}
      </Section>
      <Button title="Guardar horario" onPress={submit} disabled={!edited} loading={save.isPending} />

      {modules.bookings ? <BookingTimes settings={workspace?.settings ?? {}} onSaved={refresh} /> : null}

      <SpecialDates list={workspace?.date_exceptions ?? []} onSaved={refresh} />
    </ScrollView>
  );
}

function BookingTimes({ settings, onSaved }: { settings: Record<string, unknown>; onSaved: () => Promise<void> }) {
  const patch = usePatchWorkspace();
  const savedDuration = DURATIONS.includes(Number(settings.booking_default_duration))
    ? Number(settings.booking_default_duration)
    : 30;
  const savedStep = STEPS.includes(Number(settings.booking_step)) ? Number(settings.booking_step) : 30;
  const set = (key: 'booking_default_duration' | 'booking_step', v: number) =>
    patch.mutate({ settings: { [key]: v } }, { onSuccess: () => void onSaved(), onError: fail });
  return (
    <>
      <Section title="Duración y horarios de las citas">
        <PickerRow
          icon="hourglass-outline"
          label="Duración de una cita (sin servicio)"
          value={String(savedDuration)}
          options={DURATIONS.map((d) => ({ value: String(d), label: `${d} minutos` }))}
          onChange={(v) => set('booking_default_duration', Number(v))}
        />
        <PickerRow
          icon="repeat-outline"
          label="Las citas empiezan"
          value={String(savedStep)}
          options={STEPS.map((s) => ({
            value: String(s),
            label: `Cada ${s} min`,
            description: s === 15 ? '9:00, 9:15, 9:30, 9:45…' : s === 30 ? '9:00, 9:30, 10:00…' : '9:00, 10:00, 11:00…',
          }))}
          onChange={(v) => set('booking_step', Number(v))}
          last
        />
      </Section>
      <Text variant="caption" muted style={styles.help}>
        Si la cita es de un servicio, se usa la duración de ese servicio. Los cambios aplican a las citas nuevas.
      </Text>
    </>
  );
}

function SpecialDates({ list, onSaved }: { list: DateException[]; onSaved: () => Promise<void> }) {
  const { colors } = useTheme();
  const patch = usePatchWorkspace();
  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
  const [draft, setDraft] = useState({
    date: '',
    is_closed: true,
    opening_time: '09:00',
    closing_time: '14:00',
    reason: '',
  });
  const persist = (next: DateException[], after?: () => void) =>
    patch.mutate(
      { date_exceptions: next },
      {
        onSuccess: async () => {
          await onSaved();
          after?.();
        },
        onError: fail,
      },
    );

  function add() {
    if (!draft.date) return Alert.alert('Elige una fecha.');
    if (!draft.is_closed && draft.closing_time <= draft.opening_time)
      return Alert.alert('La hora final debe ser posterior a la inicial.');
    const row: DateException = {
      date: draft.date,
      is_closed: draft.is_closed,
      opening_time: draft.is_closed ? null : draft.opening_time,
      closing_time: draft.is_closed ? null : draft.closing_time,
      reason: draft.reason.trim() || null,
    };
    persist(
      [...sorted.filter((e) => e.date !== row.date), row].sort((a, b) => a.date.localeCompare(b.date)),
      () => setDraft({ date: '', is_closed: true, opening_time: '09:00', closing_time: '14:00', reason: '' }),
    );
  }

  const df = new Intl.DateTimeFormat('es-PE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <Section title="Fechas especiales">
      <Text variant="caption" muted style={styles.inner}>
        Días festivos, cierres o un horario distinto en una fecha concreta.
      </Text>
      {sorted.length === 0 ? (
        <Text muted style={styles.inner}>
          No hay fechas especiales.
        </Text>
      ) : (
        sorted.map((e) => (
          <View key={e.date} style={[styles.exception, { borderBottomColor: colors.border }]}>
            <View style={styles.flex}>
              <Text variant="label">{df.format(new Date(`${e.date}T00:00:00Z`))}</Text>
              <Text variant="caption" muted>
                {e.is_closed ? 'Cerrado todo el día' : `Abierto de ${e.opening_time ?? ''} a ${e.closing_time ?? ''}`}
                {e.reason ? ` · ${e.reason}` : ''}
              </Text>
            </View>
            <Pressable
              onPress={() => persist(sorted.filter((x) => x.date !== e.date))}
              accessibilityRole="button"
              accessibilityLabel="Eliminar fecha"
              hitSlop={10}>
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </Pressable>
          </View>
        ))
      )}
      <View style={styles.form}>
        <DateTimeField
          label="Fecha"
          mode="date"
          value={draft.date}
          onChange={(v) => setDraft({ ...draft, date: v })}
          minimumDate={new Date()}
        />
        <View style={styles.line}>
          <Text style={styles.flex}>Cerrado todo el día</Text>
          <Switch
            value={draft.is_closed}
            onValueChange={(v) => setDraft({ ...draft, is_closed: v })}
            trackColor={{ true: colors.primary }}
          />
        </View>
        {!draft.is_closed ? (
          <View style={styles.times}>
            <DateTimeField
              label="Desde"
              mode="time"
              value={draft.opening_time}
              onChange={(v) => setDraft({ ...draft, opening_time: v })}
            />
            <DateTimeField
              label="Hasta"
              mode="time"
              value={draft.closing_time}
              onChange={(v) => setDraft({ ...draft, closing_time: v })}
            />
          </View>
        ) : null}
        <TextField
          label="Motivo (opcional)"
          value={draft.reason}
          onChangeText={(v) => setDraft({ ...draft, reason: v })}
          placeholder="Ej. Día festivo"
          maxLength={120}
        />
        <Button title="Agregar fecha" variant="secondary" onPress={add} loading={patch.isPending} />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 16, paddingBottom: 48 },
  inner: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  help: { paddingHorizontal: 4, marginTop: -8 },
  day: { padding: 14, gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  times: { flexDirection: 'row', gap: 10 },
  exception: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  form: { gap: 12, padding: 14 },
});
