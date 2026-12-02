import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { radius, useTheme } from '@/theme';

import { Text } from './text';

const pad = (n: number) => String(n).padStart(2, '0');

function toDate(mode: 'time' | 'date', value: string): Date {
  const d = new Date();
  if (mode === 'time') {
    const [h, m] = value.split(':').map(Number);
    d.setHours(Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0, 0, 0);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, mo, da] = value.split('-').map(Number);
    d.setFullYear(y, mo - 1, da);
  }
  return d;
}

function fromDate(mode: 'time' | 'date', d: Date): string {
  return mode === 'time'
    ? `${pad(d.getHours())}:${pad(d.getMinutes())}`
    : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Native time ("HH:MM") or date ("YYYY-MM-DD") field: dialog on Android, inline spinner on iOS. */
export function DateTimeField({
  label,
  mode,
  value,
  onChange,
  disabled,
  minimumDate,
}: {
  label: string;
  mode: 'time' | 'date';
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  minimumDate?: Date;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const shown = !value
    ? 'Elegir'
    : mode === 'date'
      ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(toDate('date', value))
      : value;

  function press() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: toDate(mode, value),
        mode,
        is24Hour: true,
        minimumDate,
        onValueChange: (_e, d) => onChange(fromDate(mode, d)),
      });
    } else setOpen((o) => !o);
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={press}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shown}`}
        style={[styles.field, { borderColor: open ? colors.primary : colors.border, opacity: disabled ? 0.5 : 1 }]}>
        <View style={styles.flex}>
          <Text variant="caption" muted>
            {label}
          </Text>
          <Text>{shown}</Text>
        </View>
        <Ionicons name={mode === 'time' ? 'time-outline' : 'calendar-outline'} size={18} color={colors.textMuted} />
      </Pressable>
      {open && Platform.OS === 'ios' ? (
        <DateTimePicker
          value={toDate(mode, value)}
          mode={mode}
          display="spinner"
          locale="es-PE"
          minimumDate={minimumDate}
          onValueChange={(_e, d) => onChange(fromDate(mode, d))}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  flex: { flex: 1 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
