import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { PickerRow } from '@/components/picker-row';
import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import {
  MODULE_NAMES,
  PROVIDER_CAPS,
  PROVIDER_ERRORS,
  PROVIDER_FIELDS,
  PROVIDER_HOWTO,
  PUSH_OPTIONS,
  useDisconnectProvider,
  usePauseProvider,
  useSaveProvider,
  useSyncProvider,
  type BusinessProvider,
  type IntegrationView,
} from '@/lib/integrations';
import { useTheme } from '@/theme';

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : 'nunca';

/** WooCommerce / VTEX / PrestaShop / Odoo card of the web, as a screen. */
export function ProviderPanel({
  provider,
  integration,
}: {
  provider: BusinessProvider;
  integration: IntegrationView | null;
}) {
  const { colors } = useTheme();
  const fields = PROVIDER_FIELDS[provider];
  const caps = PROVIDER_CAPS[provider];
  const save = useSaveProvider();
  const pause = usePauseProvider();
  const disconnect = useDisconnectProvider();
  const sync = useSyncProvider();
  const [editing, setEditing] = useState(!integration);
  const [howTo, setHowTo] = useState(false);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.key, f.secret ? '' : String(integration?.config?.[f.key] ?? '')])),
  );
  const [push, setPush] = useState(String(integration?.config?.push_orders ?? 'off'));
  const [error, setError] = useState<string | null>(null);
  const name = MODULE_NAMES[provider];

  function submit() {
    setError(null);
    const body: Record<string, unknown> = {};
    for (const f of fields) {
      const v = values[f.key]?.trim() ?? '';
      if (f.secret && !v && integration?.secrets_set.includes(f.key)) continue;
      body[f.key] = v;
    }
    if (caps.pushOrders) body.push_orders = push;
    save.mutate(
      { provider, body },
      {
        onSuccess: () => {
          setEditing(false);
          Alert.alert('Conectado', `${name} quedó conectado.`);
        },
        onError: (e) => {
          const b =
            e instanceof ApiError ? (e.body as { error?: string; field?: string; message?: string } | null) : null;
          const label = fields.find((f) => f.key === b?.field)?.label ?? b?.field ?? '';
          setError(
            b?.error && PROVIDER_ERRORS[b.error]
              ? PROVIDER_ERRORS[b.error].replace('{field}', label)
              : (b?.message ?? 'No se pudo conectar.'),
          );
        },
      },
    );
  }

  function runSync(what: 'products' | 'orders') {
    sync.mutate(
      { provider, what },
      {
        onSuccess: () => Alert.alert('Sincronizando', 'Sincronizando en segundo plano. Actualiza en un momento.'),
        onError: (e) =>
          Alert.alert(
            e instanceof ApiError && e.status === 409 ? 'Ya se está sincronizando.' : 'No se pudo sincronizar.',
          ),
      },
    );
  }

  function confirmDisconnect() {
    Alert.alert(`¿Desconectar ${name}?`, 'Se dejan de sincronizar. Los productos y pedidos ya importados se quedan.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Desconectar',
        style: 'destructive',
        onPress: () => disconnect.mutate(provider, { onError: () => Alert.alert('No se pudo desconectar.') }),
      },
    ]);
  }

  const status = integration?.status;
  const statusLabel =
    status === 'active'
      ? 'Conectado'
      : status === 'error'
        ? 'Revisa la conexión'
        : status === 'paused'
          ? 'Pausado'
          : 'Sin conectar';
  const statusColor = status === 'active' ? colors.primary : status === 'error' ? colors.danger : colors.textMuted;

  return (
    <View style={styles.gap}>
      <View style={styles.row}>
        <Text variant="label" color={statusColor} style={styles.flex}>
          {statusLabel}
        </Text>
        <Button title="¿Dónde saco estos datos?" variant="ghost" onPress={() => setHowTo((v) => !v)} />
      </View>
      {howTo ? <Text muted>{PROVIDER_HOWTO[provider]}</Text> : null}
      {integration?.last_error ? (
        <Text variant="caption" color={colors.danger}>
          {integration.last_error}
        </Text>
      ) : null}

      {editing ? (
        <Section title="Datos de conexión">
          <View style={styles.form}>
            {fields.map((f) => (
              <TextField
                key={f.key}
                label={f.label}
                value={values[f.key] ?? ''}
                onChangeText={(v) => setValues((x) => ({ ...x, [f.key]: v }))}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry={f.secret}
                keyboardType={f.url ? 'url' : 'default'}
                placeholder={
                  f.secret && integration?.secrets_set.includes(f.key)
                    ? 'Guardado. Déjalo vacío para mantenerlo.'
                    : f.url
                      ? 'https://'
                      : undefined
                }
              />
            ))}
            {error ? (
              <Text variant="caption" color={colors.danger}>
                {error}
              </Text>
            ) : null}
          </View>
          {caps.pushOrders ? (
            <PickerRow
              label="Enviar a la tienda los pedidos hechos en Whasalia"
              value={push}
              options={PUSH_OPTIONS}
              onChange={setPush}
              last
            />
          ) : null}
        </Section>
      ) : null}
      {editing && caps.pushOrders ? (
        <Text variant="caption" muted>
          Para enviar pedidos, la clave REST debe tener permiso de Lectura/Escritura. Solo se envían los pedidos creados
          desde que lo actives.
        </Text>
      ) : null}

      {editing ? (
        <View style={styles.gap}>
          <Button
            title={save.isPending ? 'Probando la conexión…' : integration ? 'Guardar y probar' : 'Conectar'}
            onPress={submit}
            loading={save.isPending}
          />
          {integration ? <Button title="Cancelar" variant="ghost" onPress={() => setEditing(false)} /> : null}
        </View>
      ) : integration ? (
        <View style={styles.gap}>
          <Section title="Sincronización">
            <View style={styles.form}>
              {caps.products ? <Text>Productos: {when(integration.last_products_sync_at)}</Text> : null}
              {caps.orders ? <Text>Pedidos: {when(integration.last_orders_sync_at)}</Text> : null}
              <Text variant="caption" muted>
                Se sincroniza solo: pedidos cada 15 minutos y productos cada 6 horas. Los pedidos importados no le
                escriben al cliente.
              </Text>
              {caps.products ? (
                <Button
                  title="Sincronizar productos"
                  variant="secondary"
                  onPress={() => runSync('products')}
                  disabled={sync.isPending}
                />
              ) : null}
              {caps.orders ? (
                <Button
                  title="Importar pedidos"
                  variant="secondary"
                  onPress={() => runSync('orders')}
                  disabled={sync.isPending}
                />
              ) : null}
            </View>
          </Section>
          {caps.pushOrders ? (
            <Text variant="caption" muted>
              Enviar pedidos a la tienda: {PUSH_OPTIONS.find((o) => o.value === push)?.label}
            </Text>
          ) : null}
          <Button
            title={status === 'paused' ? 'Reanudar sincronización' : 'Pausar sincronización'}
            variant="secondary"
            loading={pause.isPending}
            onPress={() => pause.mutate({ provider, paused: status !== 'paused' })}
          />
          <Button title="Cambiar datos" variant="secondary" onPress={() => setEditing(true)} />
          <Button title="Desconectar" variant="danger" onPress={confirmDisconnect} loading={disconnect.isPending} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  form: { padding: 14, gap: 12 },
});
