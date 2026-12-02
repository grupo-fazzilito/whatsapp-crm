import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Switch, View } from 'react-native';

import { ApiError } from '@/lib/api';
import { dayLabel } from '@/lib/format';
import { money, ORDER_STATUS_LABELS, PAYMENT_LABELS } from '@/lib/labels';
import {
  useAddContactNote,
  useContact,
  useContactOrders,
  useContactPanel,
  useContactTag,
  useCustomValues,
  useSaveCustomValues,
  useTags,
  useUpdateContact,
} from '@/lib/queries';
import type { CustomField } from '@/lib/types';
import { useTheme } from '@/theme';

import { channelLabel } from './ui/channel-icon';
import { Button } from './ui/button';
import { Pill, Row, Section } from './ui/section';
import { Sheet, SheetOption } from './ui/sheet';
import { Text } from './ui/text';
import { TextField } from './ui/text-field';

function fail(err: unknown) {
  Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión e inténtalo de nuevo.');
}

/** "Contacto" tab: details, channels, tags, custom fields, notes and last orders. */
export function ContactTab({ contactId }: { contactId: string }) {
  const { colors } = useTheme();
  const contact = useContact(contactId);
  const panel = useContactPanel(contactId);
  const orders = useContactOrders(contactId);
  const custom = useCustomValues(contactId);
  const tags = useTags();
  const update = useUpdateContact(contactId);
  const tagAction = useContactTag(contactId);
  const saveCustom = useSaveCustomValues(contactId);
  const addNote = useAddContactNote(contactId);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', company: '' });
  const [tagSheet, setTagSheet] = useState(false);
  const [customSheet, setCustomSheet] = useState(false);
  const [customForm, setCustomForm] = useState<Record<string, string>>({});
  const [noteSheet, setNoteSheet] = useState(false);
  const [note, setNote] = useState('');

  if (contact.isPending) return <ActivityIndicator color={colors.primary} style={styles.pad} />;
  const ct = contact.data;
  const applied = new Set((panel.data?.tags ?? []).map((t) => t.tag_id));
  const values = new Map((custom.data?.values ?? []).map((v) => [v.custom_field_id, v.value ?? '']));
  const fields = custom.data?.fields ?? [];

  return (
    <View style={styles.wrap}>
      <Section
        title="Datos"
        action={{
          label: 'Editar',
          onPress: () => {
            setForm({
              name: ct?.name ?? '',
              phone: ct?.phone ?? '',
              email: ct?.email ?? '',
              company: ct?.company ?? '',
            });
            setEditing(true);
          },
        }}>
        <Row icon="person-outline" label="Nombre" value={ct?.name} />
        <Row icon="call-outline" label="Teléfono" value={ct?.phone} />
        <Row icon="mail-outline" label="Correo" value={ct?.email} />
        <Row icon="business-outline" label="Empresa" value={ct?.company} last />
      </Section>

      {panel.data?.identities.length ? (
        <Section title="Canales">
          {panel.data.identities.map((i, n, all) => (
            <Row
              key={i.id}
              label={channelLabel(i.channel_type)}
              value={i.handle || i.external_id}
              last={n === all.length - 1}
            />
          ))}
        </Section>
      ) : null}

      <Section title="Etiquetas del contacto" action={{ label: 'Agregar', onPress: () => setTagSheet(true) }}>
        <View style={styles.pills}>
          {panel.data?.tags.length ? (
            panel.data.tags.map((t) => (
              <Pill
                key={t.id}
                label={t.tags.name}
                color={t.tags.color}
                onRemove={() => tagAction.mutate({ tagId: t.tag_id, on: false }, { onError: fail })}
              />
            ))
          ) : (
            <Text muted>Sin etiquetas</Text>
          )}
        </View>
      </Section>

      {fields.length ? (
        <Section
          title="Campos personalizados"
          action={{
            label: 'Editar',
            onPress: () => {
              setCustomForm(Object.fromEntries(fields.map((f) => [f.id, values.get(f.id) ?? ''])));
              setCustomSheet(true);
            },
          }}>
          {fields.map((f, n) => (
            <Row
              key={f.id}
              label={f.field_name}
              value={displayValue(f, values.get(f.id))}
              last={n === fields.length - 1}
            />
          ))}
        </Section>
      ) : null}

      <Section title="Notas" action={{ label: 'Agregar', onPress: () => setNoteSheet(true) }}>
        {panel.data?.notes.length ? (
          panel.data.notes.map((n, i, all) => (
            <View
              key={n.id}
              style={[
                styles.note,
                i < all.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
              ]}>
              <Text>{n.note_text}</Text>
              <Text variant="caption" muted>
                {dayLabel(n.created_at)}
              </Text>
            </View>
          ))
        ) : (
          <Text muted style={styles.inner}>
            Sin notas. Guarda aquí lo que tu equipo debe saber de este cliente.
          </Text>
        )}
      </Section>

      <Section title="Últimos pedidos">
        {orders.data?.orders.length ? (
          orders.data.orders.map((o, i, all) => (
            <Row
              key={o.id}
              icon="receipt-outline"
              label={`Pedido #${o.number} · ${ORDER_STATUS_LABELS[o.status] ?? o.status}`}
              value={`${money(o.total, o.currency)} · ${PAYMENT_LABELS[o.payment_status] ?? o.payment_status}`}
              onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })}
              last={i === all.length - 1}
            />
          ))
        ) : (
          <Text muted style={styles.inner}>
            {orders.isPending ? 'Cargando…' : 'Aún no tiene pedidos.'}
          </Text>
        )}
      </Section>

      <Sheet
        visible={editing}
        onClose={() => setEditing(false)}
        title="Editar contacto"
        footer={
          <Button
            title="Guardar"
            loading={update.isPending}
            onPress={() =>
              update.mutate(
                {
                  name: form.name.trim(),
                  phone: form.phone.trim(),
                  email: form.email.trim(),
                  company: form.company.trim(),
                },
                { onSuccess: () => setEditing(false), onError: fail },
              )
            }
          />
        }>
        <View style={styles.form}>
          <TextField
            label="Nombre"
            value={form.name}
            onChangeText={(v) => setForm({ ...form, name: v })}
            maxLength={200}
          />
          <TextField
            label="Teléfono"
            value={form.phone}
            onChangeText={(v) => setForm({ ...form, phone: v })}
            keyboardType="phone-pad"
            maxLength={50}
          />
          <TextField
            label="Correo"
            value={form.email}
            onChangeText={(v) => setForm({ ...form, email: v })}
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={200}
          />
          <TextField
            label="Empresa"
            value={form.company}
            onChangeText={(v) => setForm({ ...form, company: v })}
            maxLength={200}
          />
        </View>
      </Sheet>

      <Sheet visible={tagSheet} onClose={() => setTagSheet(false)} title="Etiquetas del contacto">
        {!tags.data?.length ? (
          <Text muted style={styles.pad}>
            Aún no hay etiquetas. Créalas en whasalia.com.
          </Text>
        ) : (
          tags.data.map((t) => (
            <SheetOption
              key={t.id}
              multi
              label={t.name}
              icon={<View style={[styles.dot, { backgroundColor: t.color || colors.textMuted }]} />}
              selected={applied.has(t.id)}
              onPress={() => tagAction.mutate({ tagId: t.id, on: !applied.has(t.id) }, { onError: fail })}
            />
          ))
        )}
      </Sheet>

      <Sheet
        visible={customSheet}
        onClose={() => setCustomSheet(false)}
        title="Campos personalizados"
        footer={
          <Button
            title="Guardar"
            loading={saveCustom.isPending}
            onPress={() =>
              saveCustom.mutate(Object.fromEntries(Object.entries(customForm).filter(([, v]) => v.trim() !== '')), {
                onSuccess: () => setCustomSheet(false),
                onError: fail,
              })
            }
          />
        }>
        <View style={styles.form}>
          {fields.map((f) => (
            <CustomFieldInput
              key={f.id}
              field={f}
              value={customForm[f.id] ?? ''}
              onChange={(v) => setCustomForm((p) => ({ ...p, [f.id]: v }))}
            />
          ))}
        </View>
      </Sheet>

      <Sheet
        visible={noteSheet}
        onClose={() => setNoteSheet(false)}
        title="Nueva nota del contacto"
        footer={
          <Button
            title="Guardar nota"
            disabled={!note.trim()}
            loading={addNote.isPending}
            onPress={() =>
              addNote.mutate(note.trim(), {
                onSuccess: () => {
                  setNote('');
                  setNoteSheet(false);
                },
                onError: fail,
              })
            }
          />
        }>
        <View style={styles.form}>
          <TextField
            label="Nota"
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={5000}
            placeholder="Ej.: prefiere que lo llamen por la tarde"
            style={styles.multiline}
          />
        </View>
      </Sheet>
    </View>
  );
}

function displayValue(f: CustomField, v: string | undefined): string {
  if (!v) return '';
  if (f.field_type === 'boolean') return v === 'true' ? 'Sí' : 'No';
  return v;
}

function CustomFieldInput({
  field,
  value,
  onChange,
}: {
  field: CustomField;
  value: string;
  onChange: (v: string) => void;
}) {
  const { colors } = useTheme();
  if (field.field_type === 'boolean') {
    return (
      <View style={styles.switchRow}>
        <Text style={styles.flex}>{field.field_name}</Text>
        <Switch
          value={value === 'true'}
          onValueChange={(v) => onChange(v ? 'true' : 'false')}
          trackColor={{ true: colors.primary }}
          accessibilityLabel={field.field_name}
        />
      </View>
    );
  }
  if (field.field_type === 'select') {
    return (
      <View>
        <Text variant="label" muted>
          {field.field_name}
        </Text>
        {(field.field_options ?? []).map((o) => (
          <SheetOption key={o} label={o} selected={value === o} onPress={() => onChange(value === o ? '' : o)} />
        ))}
      </View>
    );
  }
  return (
    <TextField
      label={field.field_name}
      value={value}
      onChangeText={onChange}
      keyboardType={field.field_type === 'number' ? 'decimal-pad' : 'default'}
      placeholder={field.field_type === 'date' ? 'AAAA-MM-DD' : undefined}
      maxLength={field.field_type === 'date' ? 10 : 5000}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 20 },
  pad: { padding: 16 },
  inner: { paddingHorizontal: 14, paddingVertical: 12 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 14 },
  note: { paddingHorizontal: 14, paddingVertical: 12, gap: 4 },
  form: { gap: 14, paddingHorizontal: 8 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
});
