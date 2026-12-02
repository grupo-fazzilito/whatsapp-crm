import * as Clipboard from 'expo-clipboard';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { API_SCOPES, EXPIRY_DAYS, useApiKeys, useCreateApiKey, useRevokeApiKey, type ApiKey } from '@/lib/integrations';
import { fonts, radius, useTheme } from '@/theme';

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Nunca';
const KEY_ERRORS: Record<string, string> = {
  name_required: 'Escribe un nombre.',
  scopes_required: 'Elige al menos un permiso.',
  too_many_keys: 'Alcanzaste el máximo de claves activas.',
};

/** Web Integraciones › Claves de API. */
export function ApiKeysPanel() {
  const { colors } = useTheme();
  const keys = useApiKeys();
  const create = useCreateApiKey();
  const revoke = useRevokeApiKey();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>([]);
  const [days, setDays] = useState('0');
  const [secret, setSecret] = useState<string | null>(null);

  function submit() {
    if (!name.trim()) return Alert.alert(KEY_ERRORS.name_required);
    if (!scopes.length) return Alert.alert(KEY_ERRORS.scopes_required);
    create.mutate(
      { name: name.trim(), scopes, ...(days !== '0' ? { expires_in_days: Number(days) } : {}) },
      {
        onSuccess: (r) => {
          setOpen(false);
          setName('');
          setScopes([]);
          setDays('0');
          setSecret(r.secret);
        },
        onError: (e) => {
          const code = e instanceof ApiError ? (e.body as { error?: string } | null)?.error : undefined;
          Alert.alert((code && KEY_ERRORS[code]) || 'No se pudo crear la clave.');
        },
      },
    );
  }

  function confirmRevoke(k: ApiKey) {
    Alert.alert(
      `¿Revocar la clave "${k.name}"?`,
      'Las integraciones que la usen dejarán de funcionar de inmediato. Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Revocar',
          style: 'destructive',
          onPress: () => revoke.mutate(k.id, { onError: () => Alert.alert('No se pudo revocar.') }),
        },
      ],
    );
  }

  const active = (keys.data ?? []).filter((k) => !k.revoked_at);

  return (
    <View style={styles.gap}>
      <Text muted>
        Conecta n8n, Make, Zapier, tu ERP o tu propio código con la API REST. Cada clave pertenece a este espacio de
        trabajo.
      </Text>
      <Button title="Nueva clave" onPress={() => setOpen(true)} />

      {secret ? (
        <Section title="Copia tu clave ahora">
          <View style={styles.form}>
            <Text muted>
              Por seguridad no volveremos a mostrarla. Guárdala en un gestor de contraseñas o en las credenciales de tu
              herramienta.
            </Text>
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
            <Text variant="caption" muted>
              Envíala en la cabecera Authorization de cada petición a {API_URL}/api/v1.
            </Text>
            <Button title="Listo" variant="ghost" onPress={() => setSecret(null)} />
          </View>
        </Section>
      ) : null}

      <Section title="Claves">
        {keys.isPending ? (
          <Text muted style={styles.pad}>
            Cargando…
          </Text>
        ) : active.length === 0 ? (
          <Text muted style={styles.pad}>
            Aún no hay claves de API.
          </Text>
        ) : (
          active.map((k, i) => (
            <View
              key={k.id}
              style={[
                styles.item,
                i < active.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                },
              ]}>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{k.name}</Text>
                <Text variant="caption" muted>
                  {k.prefix}… · creada {day(k.created_at)} · último uso: {day(k.last_used_at)}
                  {k.expires_at ? ` · vence ${day(k.expires_at)}` : ''}
                </Text>
                <Text variant="caption" muted>
                  {k.scopes.map((s) => API_SCOPES.find((x) => x.value === s)?.label ?? s).join(', ')}
                </Text>
              </View>
              <Pressable onPress={() => confirmRevoke(k)} accessibilityRole="button" hitSlop={6}>
                <Text variant="label" color={colors.danger}>
                  Revocar
                </Text>
              </Pressable>
            </View>
          ))
        )}
      </Section>

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Nueva clave de API"
        footer={<Button title="Crear clave" onPress={submit} loading={create.isPending} />}>
        <View style={styles.form}>
          <TextField label="Nombre" value={name} onChangeText={setName} placeholder="Ej.: n8n producción" />
          <Text variant="label" muted>
            Permisos
          </Text>
          {API_SCOPES.map((s) => {
            const on = scopes.includes(s.value);
            return (
              <Pressable
                key={s.value}
                onPress={() => setScopes((x) => (on ? x.filter((y) => y !== s.value) : [...x, s.value]))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={styles.check}>
                <Ionicons
                  name={on ? 'checkbox' : 'square-outline'}
                  size={22}
                  color={on ? colors.primary : colors.textMuted}
                />
                <Text style={styles.flex}>{s.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.form}>
          <Text variant="label" muted>
            Vencimiento
          </Text>
          <View style={styles.chips}>
            {EXPIRY_DAYS.map((d) => {
              const on = days === String(d);
              return (
                <Pressable
                  key={d}
                  onPress={() => setDays(String(d))}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[styles.chip, { borderColor: on ? colors.primary : colors.border }]}>
                  <Text variant="label" color={on ? colors.primary : colors.text}>
                    {d ? `${d} días` : 'Sin vencimiento'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 12 },
  form: { padding: 14, gap: 10 },
  pad: { padding: 14 },
  mono: { fontFamily: fonts.medium, fontSize: 13, padding: 10, borderRadius: radius.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
});
