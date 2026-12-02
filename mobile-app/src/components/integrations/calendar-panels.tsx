import { useQuery } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';

import { PickerRow } from '@/components/picker-row';
import { Button } from '@/components/ui/button';
import { Row, Section } from '@/components/ui/section';
import { Segmented } from '@/components/ui/segmented';
import { Text } from '@/components/ui/text';
import { api, ApiError } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { useCalendly, useGcalStatus, type GcalConnection } from '@/lib/integrations';
import { useAction } from '@/lib/queries';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';

/**
 * Connecting runs an OAuth redirect on the web session, which the app cannot
 * hold in a browser: it opens whasalia.com, where the person signs in and connects.
 */
function openWebIntegrations() {
  void WebBrowser.openBrowserAsync(`${API_URL}/settings?tab=integrations`);
}

const STATUS: Record<string, string> = {
  active: 'Activo',
  error: 'Con errores',
  revoked: 'Desconectado: vuelve a conectar',
};

/** Web Integraciones › Google Calendar. */
export function GcalPanel() {
  const { colors } = useTheme();
  const { modules, workspace, refresh } = useSession();
  const status = useGcalStatus();
  const staff = useQuery({
    queryKey: ['business', 'staff', 'mini'],
    enabled: modules.staff,
    queryFn: async () => (await api<{ staff: { id: string; name: string }[] }>('/api/business/staff')).staff,
  });
  const disconnect = useAction(
    (b: { staff_id: string } | { scope: 'business' }) =>
      api('/api/integrations/google/disconnect', { method: 'POST', body: b }),
    () => [['integrations', 'gcal']],
  );
  const [savingMode, setSavingMode] = useState(false);

  if (!modules.bookings)
    return (
      <Text muted>
        Google Calendar sincroniza tus citas. Para usarlo, activa «Citas y reservas» en Configuración del negocio ›
        Industria y módulos.
      </Text>
    );
  if (status.isPending) return <Text muted>Cargando estado de Google Calendar…</Text>;
  if (!status.data?.configured)
    return <Text muted>La integración con Google Calendar aún no está habilitada en la plataforma.</Text>;

  const mode: 'business' | 'staff' =
    modules.staff && (workspace?.settings as { calendar_mode?: string } | null)?.calendar_mode !== 'business'
      ? 'staff'
      : 'business';

  async function changeMode(next: 'business' | 'staff') {
    if (next === mode) return;
    setSavingMode(true);
    try {
      await api('/api/integrations/google/mode', { method: 'PUT', body: { mode: next } });
      await refresh();
      Alert.alert('Listo', 'Las próximas citas se pasan al calendario elegido.');
    } catch {
      Alert.alert('No se pudo guardar');
    } finally {
      setSavingMode(false);
    }
  }

  function confirmDisconnect(c: GcalConnection) {
    Alert.alert('Desconectar Google Calendar', c.google_email ?? '', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Desconectar',
        style: 'destructive',
        onPress: () =>
          disconnect.mutate(c.staff_id ? { staff_id: c.staff_id } : { scope: 'business' }, {
            onSuccess: () => Alert.alert('Google Calendar desconectado'),
            onError: (e) => Alert.alert(e instanceof ApiError ? e.message : 'No se pudo desconectar.'),
          }),
      },
    ]);
  }

  const connections = status.data.connections;
  const shown = mode === 'business' ? connections.filter((c) => !c.staff_id) : connections.filter((c) => c.staff_id);
  const staffName = (id: string | null) => staff.data?.find((s) => s.id === id)?.name ?? 'Profesional';

  return (
    <View style={styles.gap}>
      <Text muted>
        Conecta un Google Calendar general para todo el negocio, o uno por cada profesional: las citas se crean como
        eventos y los horarios ocupados no se ofrecen a los clientes.
      </Text>
      {modules.staff ? (
        <View style={styles.gap}>
          <Text variant="label">¿Cómo quieres usar Google Calendar?</Text>
          <Segmented
            value={mode}
            onChange={(m) => !savingMode && void changeMode(m)}
            options={[
              { value: 'business', label: 'Un calendario general' },
              { value: 'staff', label: 'Uno por profesional' },
            ]}
          />
        </View>
      ) : null}
      <Section title={mode === 'business' ? 'Calendario del negocio' : 'Calendario de cada profesional'}>
        {shown.length === 0 ? (
          <Text muted style={styles.pad}>
            Aún no hay calendarios conectados.
          </Text>
        ) : (
          shown.map((c, i) => (
            <Row
              key={c.id}
              label={
                c.staff_id ? `${staffName(c.staff_id)} · ${c.google_email ?? ''}` : (c.google_email ?? 'Conectado')
              }
              value={`${STATUS[c.status] ?? c.status} · última sincronización: ${when(c.last_synced_at)}${
                c.sync_errors ? ` · ${c.sync_errors} errores` : ''
              }`}
              right={<Button title="Desconectar" variant="ghost" onPress={() => confirmDisconnect(c)} />}
              last={i === shown.length - 1}
            />
          ))
        )}
      </Section>
      <Button title="Conectar en whasalia.com" variant="secondary" onPress={openWebIntegrations} />
      <Text variant="caption" muted>
        La conexión con Google se hace en el navegador: inicia sesión en whasalia.com y pulsa «Conectar Google
        Calendar».
      </Text>
      {connections.some((c) => c.status !== 'active') ? (
        <Text variant="caption" color={colors.danger}>
          Algún calendario tiene errores o se desconectó. Vuelve a conectarlo desde whasalia.com.
        </Text>
      ) : null}
    </View>
  );
}

/** Web Integraciones › Calendly. */
export function CalendlyPanel() {
  const { colors } = useTheme();
  const q = useCalendly();
  const [map, setMap] = useState<Record<string, { service_id: string | null; staff_id: string | null }> | null>(null);
  const save = useAction(
    (mappings: { id: string; service_id: string | null; staff_id: string | null }[]) =>
      api('/api/integrations/calendly/event-types', { method: 'PUT', body: { mappings } }),
    () => [['integrations', 'calendly']],
  );
  const refreshTypes = useAction(
    () => api('/api/integrations/calendly/event-types', { method: 'POST' }),
    () => [['integrations', 'calendly']],
  );
  const disconnect = useAction(
    () => api('/api/integrations/calendly/disconnect', { method: 'POST' }),
    () => [
      ['integrations', 'calendly'],
      ['integrations', 'business'],
    ],
  );

  if (q.isPending) return <Text muted>Cargando…</Text>;
  if (!q.data) return <Text muted>No pudimos completar la acción con Calendly. Inténtalo de nuevo.</Text>;
  const d = q.data;
  if (!d.configured) return <Text muted>La conexión con Calendly todavía no está activa en la plataforma.</Text>;

  const intro = (
    <Text muted>
      Conecta el Calendly de tu negocio: tu agente de IA ofrece y reserva sus horarios, y las citas agendadas en
      Calendly aparecen en Whasalia.
    </Text>
  );

  if (!d.connection)
    return (
      <View style={styles.gap}>
        {intro}
        <Text>• Asigna cada tipo de cita de Calendly a un servicio de Whasalia.</Text>
        <Text>• Tu agente de IA ofrece los horarios libres de Calendly y reserva en el chat.</Text>
        <Text>• Las citas y cancelaciones hechas en Calendly se registran en Whasalia.</Text>
        <Button title="Conectar en whasalia.com" onPress={openWebIntegrations} />
        <Text variant="caption" muted>
          La conexión con Calendly se hace en el navegador: inicia sesión en whasalia.com y pulsa «Conectar Calendly».
        </Text>
      </View>
    );

  const c = d.connection;
  const current =
    map ?? Object.fromEntries(d.event_types.map((e) => [e.id, { service_id: e.service_id, staff_id: e.staff_id }]));
  const set = (id: string, patch: Partial<{ service_id: string | null; staff_id: string | null }>) =>
    setMap({ ...current, [id]: { ...current[id], ...patch } });

  function submit() {
    save.mutate(
      d.event_types.map((e) => ({ id: e.id, ...current[e.id] })),
      {
        onSuccess: () => {
          setMap(null);
          Alert.alert('Guardado');
        },
        onError: (e) =>
          Alert.alert(
            e instanceof ApiError && (e.body as { error?: string } | null)?.error === 'service_used_twice'
              ? 'Un servicio solo puede estar ligado a un tipo de cita.'
              : 'No pudimos completar la acción con Calendly. Inténtalo de nuevo.',
          ),
      },
    );
  }

  return (
    <View style={styles.gap}>
      {intro}
      <Section title="Cuenta">
        <Row label="Conectado" value={[c.name, c.email].filter(Boolean).join(' · ')} />
        <Row
          label="Reservas por chat"
          value={
            c.can_book == null
              ? 'Se confirmará con la primera reserva'
              : c.can_book
                ? 'Directas en Calendly'
                : 'Con enlace (tu plan de Calendly no permite reservar por API)'
          }
        />
        <Row
          label="Citas hechas en Calendly"
          value={c.webhook_active ? 'Llegan al instante' : 'Se revisan cada 5 minutos'}
          last
        />
      </Section>
      {c.status !== 'active' ? (
        <Text variant="caption" color={colors.danger}>
          {STATUS[c.status] ?? c.status}. Vuelve a conectar desde whasalia.com.
        </Text>
      ) : null}

      <Section title="Tipos de cita">
        {d.event_types.length === 0 ? (
          <Text muted style={styles.pad}>
            Tu cuenta de Calendly no tiene tipos de cita.
          </Text>
        ) : (
          d.event_types.map((e) => (
            <View key={e.id} style={[styles.type, { borderBottomColor: colors.border }]}>
              <Text variant="bodyStrong" style={styles.typeTitle}>
                {e.name}
                {e.duration_minutes ? ` · ${e.duration_minutes} min` : ''}
                {e.active ? '' : ' · Inactivo'}
              </Text>
              <PickerRow
                label="Servicio en Whasalia"
                value={current[e.id]?.service_id ?? ''}
                options={[{ value: '', label: 'No usar' }, ...d.services.map((s) => ({ value: s.id, label: s.name }))]}
                onChange={(v) => set(e.id, { service_id: v || null })}
              />
              <PickerRow
                label="Personal (opcional)"
                value={current[e.id]?.staff_id ?? ''}
                options={[{ value: '', label: 'Sin asignar' }, ...d.staff.map((s) => ({ value: s.id, label: s.name }))]}
                onChange={(v) => set(e.id, { staff_id: v || null })}
                last
              />
            </View>
          ))
        )}
      </Section>
      <Text variant="caption" muted>
        Elige qué servicio reserva cada tipo de cita. Los que no tengan servicio no se usan en Whasalia.
      </Text>
      <Button title="Guardar" onPress={submit} loading={save.isPending} disabled={!map} />
      <Button
        title="Actualizar tipos de cita"
        variant="secondary"
        loading={refreshTypes.isPending}
        onPress={() =>
          refreshTypes.mutate(undefined, { onError: () => Alert.alert('No pudimos actualizar los tipos de cita.') })
        }
      />
      {c.scheduling_url ? (
        <Button title="Abrir Calendly" variant="secondary" onPress={() => void Linking.openURL(c.scheduling_url!)} />
      ) : null}
      <Button
        title="Desconectar"
        variant="danger"
        loading={disconnect.isPending}
        onPress={() =>
          Alert.alert('¿Desconectar Calendly?', 'Las reservas que ya están en Whasalia se mantienen.', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Desconectar', style: 'destructive', onPress: () => disconnect.mutate(undefined) },
          ])
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 12 },
  pad: { padding: 14 },
  type: { borderBottomWidth: StyleSheet.hairlineWidth },
  typeTitle: { paddingHorizontal: 14, paddingTop: 12 },
});
