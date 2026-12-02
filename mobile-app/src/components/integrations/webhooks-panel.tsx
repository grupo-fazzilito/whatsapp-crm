import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { api, ApiError } from '@/lib/api';
import {
  EVENT_GROUPS,
  EVENT_LABELS,
  WEBHOOK_ERRORS,
  useDeleteWebhook,
  useSaveWebhook,
  useWebhookDeliveries,
  useWebhooks,
  type WebhookEndpoint,
} from '@/lib/integrations';
import { useQueryClient } from '@tanstack/react-query';
import { fonts, radius, useTheme } from '@/theme';

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';
const errText = (e: unknown, fallback: string) => {
  const code = e instanceof ApiError ? (e.body as { error?: string } | null)?.error : undefined;
  return (code && WEBHOOK_ERRORS[code]) || fallback;
};
type Draft = { id?: string; url: string; description: string; all: boolean; events: string[] };
const DELIVERY_FILTERS = [
  { value: 'all', label: 'Todas' },
  { value: 'pending', label: 'Pendiente' },
  { value: 'delivered', label: 'Entregada' },
  { value: 'failed', label: 'Fallida' },
];

/** Web Integraciones › Webhooks: endpoints, test, rotate secret, deliveries and resend. */
export function WebhooksPanel() {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const hooks = useWebhooks();
  const save = useSaveWebhook();
  const remove = useDeleteWebhook();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [deliveriesOf, setDeliveriesOf] = useState<WebhookEndpoint | null>(null);
  const [filter, setFilter] = useState('all');
  const deliveries = useWebhookDeliveries(deliveriesOf?.id ?? null, filter);

  function submit() {
    if (!draft) return;
    const body = {
      url: draft.url.trim(),
      description: draft.description.trim() || null,
      events: draft.all ? ['*'] : draft.events,
    };
    if (!draft.all && !draft.events.length) return Alert.alert(WEBHOOK_ERRORS.events_required);
    save.mutate(
      { id: draft.id, body },
      {
        onSuccess: (r) => {
          setDraft(null);
          if (r.secret) setSecret(r.secret);
        },
        onError: (e) => Alert.alert(errText(e, 'No se pudo guardar el endpoint.')),
      },
    );
  }

  async function test(ep: WebhookEndpoint) {
    try {
      const r = await api<{
        result: { delivered: boolean; status: number | null; durationMs: number; error?: string };
      }>(`/api/integrations/webhooks/${ep.id}/test`, { method: 'POST' });
      Alert.alert(
        r.result.delivered ? 'Prueba entregada' : 'La prueba falló',
        `${r.result.status ?? 'Sin respuesta'} · ${r.result.durationMs} ms${r.result.error ? `\n${r.result.error}` : ''}`,
      );
      void qc.invalidateQueries({ queryKey: ['integrations', 'webhooks'] });
    } catch (e) {
      Alert.alert(errText(e, 'No se pudo enviar la prueba.'));
    }
  }

  function rotate(ep: WebhookEndpoint) {
    Alert.alert('Rotar secreto', 'El secreto actual deja de servir. Tendrás que actualizarlo en tu sistema.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Rotar',
        onPress: async () => {
          try {
            const r = await api<{ secret: string }>(`/api/integrations/webhooks/${ep.id}/rotate-secret`, {
              method: 'POST',
            });
            setSecret(r.secret);
          } catch (e) {
            Alert.alert(errText(e, 'No se pudo rotar el secreto.'));
          }
        },
      },
    ]);
  }

  function confirmDelete(ep: WebhookEndpoint) {
    Alert.alert('Eliminar endpoint', ep.url, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => remove.mutate(ep.id, { onError: () => Alert.alert('No se pudo eliminar.') }),
      },
    ]);
  }

  async function resend(id: string) {
    try {
      const r = await api<{ result: { delivered: boolean; status: number | null; error?: string } }>(
        `/api/integrations/webhooks/deliveries/${id}/resend`,
        { method: 'POST' },
      );
      Alert.alert(
        r.result.delivered
          ? `Reenviada (${r.result.status})`
          : `El reenvío falló: ${r.result.error ?? r.result.status ?? ''}`,
      );
      void deliveries.refetch();
    } catch (e) {
      Alert.alert(errText(e, 'El reenvío falló.'));
    }
  }

  const list = hooks.data ?? [];

  return (
    <View style={styles.gap}>
      <Text muted>
        Recibe eventos en tu URL (POST JSON firmado con HMAC-SHA256). Reintentos automáticos: 1 min, 5 min, 30 min, 2 h,
        6 h y 24 h.
      </Text>
      <Button title="Agregar endpoint" onPress={() => setDraft({ url: '', description: '', all: true, events: [] })} />

      {secret ? (
        <Section title="Secreto de firma">
          <View style={styles.form}>
            <Text muted>Úsalo para verificar la cabecera X-Whasalia-Signature. No volveremos a mostrarlo.</Text>
            <Text selectable style={[styles.mono, { backgroundColor: colors.surfaceAlt }]}>
              {secret}
            </Text>
            <Button
              title="Copiar"
              variant="secondary"
              onPress={async () => {
                await Clipboard.setStringAsync(secret);
                Alert.alert('Copiado');
              }}
            />
            <Button title="Listo" variant="ghost" onPress={() => setSecret(null)} />
          </View>
        </Section>
      ) : null}

      {hooks.isPending ? (
        <Text muted>Cargando…</Text>
      ) : list.length === 0 ? (
        <Text muted>Aún no hay endpoints.</Text>
      ) : (
        list.map((ep) => (
          <View key={ep.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text variant="bodyStrong" numberOfLines={2}>
                  {ep.url}
                </Text>
                {ep.description ? (
                  <Text variant="caption" muted>
                    {ep.description}
                  </Text>
                ) : null}
              </View>
              <Switch
                value={ep.active}
                onValueChange={(v) =>
                  save.mutate(
                    { id: ep.id, body: { active: v } },
                    { onError: (e) => Alert.alert(errText(e, 'No se pudo guardar.')) },
                  )
                }
                trackColor={{ true: colors.primary }}
                accessibilityLabel={`Activo: ${ep.url}`}
              />
            </View>
            <Text variant="caption" muted>
              {ep.events.includes('*') ? 'Todos los eventos' : ep.events.map((e) => EVENT_LABELS[e] ?? e).join(', ')}
            </Text>
            <Text variant="caption" muted>
              Última entrega: {when(ep.last_success_at)} · último fallo: {when(ep.last_failure_at)}
              {ep.failure_count ? ` · ${ep.failure_count} fallos seguidos` : ''}
            </Text>
            {ep.disabled_at ? (
              <Text variant="caption" color={colors.danger}>
                Desactivado automáticamente{ep.disabled_reason ? `: ${ep.disabled_reason}` : ''}
              </Text>
            ) : null}
            <View style={styles.actions}>
              <Small
                label="Editar"
                onPress={() =>
                  setDraft({
                    id: ep.id,
                    url: ep.url,
                    description: ep.description ?? '',
                    all: ep.events.includes('*'),
                    events: ep.events.filter((e) => e !== '*'),
                  })
                }
              />
              <Small label="Enviar prueba" onPress={() => test(ep)} />
              <Small
                label="Entregas"
                onPress={() => {
                  setFilter('all');
                  setDeliveriesOf(ep);
                }}
              />
              <Small label="Rotar secreto" onPress={() => rotate(ep)} />
              <Small label="Eliminar" danger onPress={() => confirmDelete(ep)} />
            </View>
          </View>
        ))
      )}

      <Sheet
        visible={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? 'Editar endpoint' : 'Agregar endpoint'}
        footer={<Button title="Guardar" onPress={submit} loading={save.isPending} />}>
        {draft ? (
          <View style={styles.form}>
            <TextField
              label="URL del endpoint"
              value={draft.url}
              onChangeText={(v) => setDraft({ ...draft, url: v })}
              autoCapitalize="none"
              keyboardType="url"
              placeholder="https://"
            />
            <Text variant="caption" muted>
              Debe ser https. Las direcciones privadas o internas se rechazan.
            </Text>
            <TextField
              label="Descripción (opcional)"
              value={draft.description}
              onChangeText={(v) => setDraft({ ...draft, description: v })}
            />
            <View style={styles.row}>
              <Text style={styles.flex}>Todos los eventos (también los futuros)</Text>
              <Switch
                value={draft.all}
                onValueChange={(v) => setDraft({ ...draft, all: v })}
                trackColor={{ true: colors.primary }}
              />
            </View>
            {!draft.all
              ? EVENT_GROUPS.map((g) => (
                  <View key={g.label} style={styles.group}>
                    <Text variant="label" muted>
                      {g.label}
                    </Text>
                    {g.events.map((e) => {
                      const on = draft.events.includes(e);
                      return (
                        <Pressable
                          key={e}
                          onPress={() =>
                            setDraft({
                              ...draft,
                              events: on ? draft.events.filter((x) => x !== e) : [...draft.events, e],
                            })
                          }
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          style={styles.check}>
                          <Ionicons
                            name={on ? 'checkbox' : 'square-outline'}
                            size={22}
                            color={on ? colors.primary : colors.textMuted}
                          />
                          <Text>{EVENT_LABELS[e]}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ))
              : null}
          </View>
        ) : null}
      </Sheet>

      <Sheet visible={!!deliveriesOf} onClose={() => setDeliveriesOf(null)} title="Entregas recientes">
        <View style={styles.form}>
          <View style={styles.chips}>
            {DELIVERY_FILTERS.map((f) => {
              const on = f.value === filter;
              return (
                <Pressable
                  key={f.value}
                  onPress={() => setFilter(f.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[styles.chip, { borderColor: on ? colors.primary : colors.border }]}>
                  <Text variant="label" color={on ? colors.primary : colors.text}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {deliveries.isPending ? (
            <Text muted>Cargando…</Text>
          ) : !deliveries.data?.length ? (
            <Text muted>Sin entregas todavía.</Text>
          ) : (
            deliveries.data.map((d) => (
              <View key={d.id} style={[styles.delivery, { borderColor: colors.border }]}>
                <View style={styles.flex}>
                  <Text variant="label">{EVENT_LABELS[d.event_type] ?? d.event_type}</Text>
                  <Text variant="caption" muted>
                    {DELIVERY_FILTERS.find((f) => f.value === d.status)?.label} · {d.response_status ?? 'Sin respuesta'}{' '}
                    · {d.attempts} intento(s) · {when(d.created_at)}
                  </Text>
                  {d.error ? (
                    <Text variant="caption" color={colors.danger}>
                      {d.error}
                    </Text>
                  ) : null}
                </View>
                <Pressable onPress={() => resend(d.id)} accessibilityRole="button" hitSlop={6}>
                  <Text variant="label" color={colors.primary}>
                    Reenviar
                  </Text>
                </Pressable>
              </View>
            ))
          )}
        </View>
      </Sheet>
    </View>
  );
}

function Small({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  const { colors } = useTheme();
  const c = danger ? colors.danger : colors.primary;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={4} style={[styles.small, { borderColor: c }]}>
      <Text variant="caption" color={c} style={styles.bold}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 12 },
  bold: { fontFamily: fonts.semibold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  form: { padding: 14, gap: 10 },
  mono: { fontFamily: fonts.medium, fontSize: 13, padding: 10, borderRadius: radius.md },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, padding: 14, gap: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  small: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  group: { gap: 4 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  delivery: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 10,
  },
});
