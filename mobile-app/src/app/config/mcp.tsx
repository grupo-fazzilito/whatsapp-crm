import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { Sheet } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { api, ApiError } from '@/lib/api';
import { useAction } from '@/lib/queries';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

interface Connections {
  mcp_url: string;
  all: boolean;
  connections: {
    id: string;
    client_name: string;
    created_at: string;
    last_used_at: string | null;
    user: { name: string | null; email: string | null } | null;
  }[];
}
interface Activity {
  activity: {
    id: string;
    client_name: string;
    summary: string;
    undone_at: string | null;
    created_at: string;
    undoable: boolean;
  }[];
}

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : 'Nunca';

const HELP: { title: string; steps: string }[] = [
  {
    title: 'Claude (web o escritorio)',
    steps: 'Configuración → Conectores → Agregar conector personalizado. Pega la dirección, guarda y pulsa Conectar.',
  },
  {
    title: 'ChatGPT',
    steps:
      'Configuración → Apps y conectores → Crear (con el modo desarrollador activo). Pega la dirección y elige OAuth como autenticación.',
  },
  { title: 'Claude Code', steps: 'En la terminal, ejecuta este comando y luego /mcp para iniciar sesión:' },
  {
    title: 'Cursor, n8n y otros',
    steps:
      'Agrega un servidor MCP de tipo HTTP con la dirección. Si la app no admite inicio de sesión, crea una clave de API con el permiso «Conector MCP» y envíala como Authorization: Bearer.',
  },
];

/** Web Ajustes › Conector MCP (every member; admins see the whole team's apps and changes). */
export default function McpScreen() {
  const { colors } = useTheme();
  const isAdmin = useSession().can('admin');
  const conns = useQuery({
    queryKey: ['mcp', 'connections'],
    queryFn: () => api<Connections>('/api/integrations/mcp/connections'),
  });
  const activity = useQuery({
    queryKey: ['mcp', 'activity'],
    queryFn: () => api<Activity>('/api/integrations/mcp/activity'),
  });
  const revoke = useAction(
    (id: string) => api(`/api/integrations/mcp/connections/${id}`, { method: 'DELETE' }),
    () => [['mcp', 'connections']],
  );
  const undo = useAction(
    (id: string) => api(`/api/integrations/mcp/activity/${id}/undo`, { method: 'POST' }),
    () => [['mcp', 'activity']],
  );
  const [help, setHelp] = useState(false);

  if (conns.isPending) return <StateView loading />;
  if (conns.isError || !conns.data)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="Algo salió mal. Inténtalo de nuevo."
        action={{ title: 'Reintentar', onPress: () => conns.refetch() }}
      />
    );
  const url = conns.data.mcp_url;

  async function copy() {
    await Clipboard.setStringAsync(url);
    Alert.alert('Dirección copiada');
  }

  function confirmRevoke(c: Connections['connections'][number]) {
    Alert.alert(
      `¿Desconectar ${c.client_name}?`,
      'La app pierde el acceso al instante. Para volver a usarla habrá que conectarla de nuevo.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desconectar',
          style: 'destructive',
          onPress: () =>
            revoke.mutate(c.id, {
              onSuccess: () => Alert.alert(`${c.client_name} desconectada`),
              onError: () => Alert.alert('Algo salió mal. Inténtalo de nuevo.'),
            }),
        },
      ],
    );
  }

  function runUndo(id: string) {
    undo.mutate(id, {
      onSuccess: () => Alert.alert('Cambio deshecho'),
      onError: (e) =>
        Alert.alert(
          (e instanceof ApiError ? (e.body as { error?: string } | null)?.error : null) === 'gone'
            ? 'Ya no existe: se borró o cambió desde el panel.'
            : 'Algo salió mal. Inténtalo de nuevo.',
        ),
    });
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={conns.isRefetching || activity.isRefetching}
          onRefresh={() => {
            void conns.refetch();
            void activity.refetch();
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }>
      <Text muted>
        Conecta tu asistente de IA (Claude, ChatGPT, Cursor…) a Whasalia. Trabaja con tus mismos permisos: lo que tu rol
        y los módulos activos te dejan hacer en el panel.
      </Text>

      <Section title="Dirección del conector">
        <View style={styles.form}>
          <Text selectable style={[styles.mono, { backgroundColor: colors.surfaceAlt }]}>
            {url}
          </Text>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Button title="Copiar dirección" variant="secondary" onPress={copy} />
            </View>
            <View style={styles.flex}>
              <Button title="¿Cómo se conecta?" variant="ghost" onPress={() => setHelp(true)} />
            </View>
          </View>
          <Text variant="caption" muted>
            Leer y configurar es gratis. Cada mensaje que responda desde el conector descuenta 1 crédito, y lo que ya
            consume créditos en Whasalia los sigue consumiendo.
          </Text>
        </View>
      </Section>

      <Section title="Apps conectadas">
        {conns.data.connections.length === 0 ? (
          <Text muted style={styles.pad}>
            Aún no hay apps conectadas.
          </Text>
        ) : (
          conns.data.connections.map((c, i) => (
            <View
              key={c.id}
              style={[
                styles.item,
                i < conns.data.connections.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                },
              ]}>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{c.client_name}</Text>
                <Text variant="caption" muted>
                  Conectada por {c.user?.name || c.user?.email || '—'} el {when(c.created_at)} · último uso:{' '}
                  {when(c.last_used_at)}
                </Text>
              </View>
              <Pressable onPress={() => confirmRevoke(c)} accessibilityRole="button" hitSlop={6}>
                <Text variant="label" color={colors.danger}>
                  Desconectar
                </Text>
              </Pressable>
            </View>
          ))
        )}
      </Section>

      <Section title="Cambios hechos por el conector">
        {activity.isPending ? (
          <Text muted style={styles.pad}>
            Cargando…
          </Text>
        ) : !activity.data?.activity.length ? (
          <Text muted style={styles.pad}>
            Todavía no hay cambios.
          </Text>
        ) : (
          activity.data.activity.map((x, i, all) => (
            <View
              key={x.id}
              style={[
                styles.item,
                i < all.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
              ]}>
              <View style={styles.flex}>
                <Text>{x.summary}</Text>
                <Text variant="caption" muted>
                  {x.client_name} · {when(x.created_at)}
                </Text>
              </View>
              {x.undone_at ? (
                <Text variant="caption" muted>
                  Deshecho
                </Text>
              ) : x.undoable ? (
                <Pressable
                  onPress={() => runUndo(x.id)}
                  accessibilityRole="button"
                  hitSlop={6}
                  disabled={undo.isPending}>
                  <Text variant="label" color={colors.primary}>
                    Deshacer
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </Section>
      {isAdmin ? (
        <Text variant="caption" muted>
          Como administrador ves y puedes desconectar las apps de todo el equipo.
        </Text>
      ) : null}

      <Sheet visible={help} onClose={() => setHelp(false)} title="Cómo conectar tu asistente de IA">
        <View style={styles.help}>
          <Text muted>
            Copia la dirección del conector y agrégala en tu app. Te pedirá iniciar sesión en Whasalia y elegir el
            negocio. Cada persona del equipo puede conectar el suyo y tendrá los permisos de su rol.
          </Text>
          {HELP.map((h) => (
            <View key={h.title} style={styles.helpItem}>
              <Text variant="bodyStrong">{h.title}</Text>
              <Text muted>{h.steps}</Text>
              {h.title === 'Claude Code' ? (
                <Text selectable style={[styles.mono, { backgroundColor: colors.surfaceAlt }]}>
                  claude mcp add --transport http whasalia {url}
                </Text>
              ) : null}
            </View>
          ))}
          <Text variant="bodyStrong">Seguridad</Text>
          <Text muted>
            La IA conectada actúa como la persona que aprobó el acceso, con su rol: un agente no puede cambiar agentes
            de IA, automatizaciones ni flujos. Todo queda registrado y los cambios se pueden deshacer.
          </Text>
        </View>
      </Sheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  form: { padding: 14, gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  pad: { padding: 14 },
  mono: { fontFamily: fonts.medium, fontSize: 13, padding: 10, borderRadius: radius.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  help: { padding: 16, gap: 12 },
  helpItem: { gap: 4 },
});
