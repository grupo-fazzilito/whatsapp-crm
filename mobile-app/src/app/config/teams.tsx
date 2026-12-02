import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Fab } from '@/components/ui/fab';
import { Button } from '@/components/ui/button';
import { Row, Section } from '@/components/ui/section';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import {
  useAvailability,
  useDeleteTeam,
  useSaveTeam,
  useTeamSettings,
  useTeamsData,
  type TeamsData,
} from '@/lib/settings-queries';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

type Draft = { id?: string; name: string; description: string; member_ids: string[] };

const fail = (err: unknown) =>
  Alert.alert(
    'No se pudo guardar',
    err instanceof ApiError && err.message === 'name_taken'
      ? 'Ya existe un grupo con ese nombre.'
      : err instanceof ApiError
        ? err.message
        : 'Revisa tu conexión.',
  );

/** Web Ajustes › Grupos de atención: auto assignment, availability and groups. */
export default function TeamsScreen() {
  const { colors } = useTheme();
  const { can, user } = useSession();
  const isAdmin = can('admin');
  const data = useTeamsData();
  const settings = useTeamSettings();
  const availability = useAvailability();
  const saveTeam = useSaveTeam();
  const deleteTeam = useDeleteTeam();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [picker, setPicker] = useState<'mode' | 'team' | null>(null);

  if (data.isPending) return <StateView loading />;
  if (data.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No se pudieron cargar los grupos"
        action={{ title: 'Reintentar', onPress: () => data.refetch() }}
      />
    );

  const { teams, members } = data.data;
  const s = data.data.settings;
  const byId = new Map(members.map((m) => [m.user_id, m]));
  const nameOf = (m: TeamsData['members'][number]) => m.full_name || m.email;
  const setSetting = (patch: Partial<TeamsData['settings']>) => {
    setPicker(null);
    settings.mutate(patch, { onError: fail });
  };

  function confirmDelete(id: string, name: string) {
    Alert.alert(
      'Eliminar grupo',
      `¿Eliminar el grupo ${name}? Las conversaciones se mantienen, solo dejan de pertenecer al grupo.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => deleteTeam.mutate(id, { onSuccess: () => setDraft(null), onError: fail }),
        },
      ],
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={data.isRefetching}
            onRefresh={() => void data.refetch()}
            tintColor={colors.primary}
          />
        }>
        <Text muted>
          Agrupa a tus miembros (por ejemplo Ventas o Soporte) para transferirles conversaciones y repartirlas
          automáticamente. No tiene que ver con las citas.
        </Text>

        <Section title="Asignación automática">
          <Row
            icon="shuffle-outline"
            label="Modo"
            value={s.auto_assign === 'round_robin' ? 'Por turnos (round robin)' : 'Desactivada'}
            onPress={isAdmin ? () => setPicker('mode') : undefined}
          />
          <Row
            icon="people-outline"
            label="Grupo que recibe las conversaciones"
            value={teams.find((t) => t.id === s.default_team_id)?.name ?? 'Todos los miembros'}
            onPress={isAdmin && s.auto_assign !== 'off' ? () => setPicker('team') : undefined}
            last
          />
        </Section>
        <Text variant="caption" muted style={styles.help}>
          {isAdmin
            ? 'Se asigna cuando una conversación nueva recibe su primer mensaje y ningún agente de IA la atiende, o cuando la IA la pasa a una persona. Primero recibe quien lleva más tiempo sin una asignación.'
            : 'Solo los administradores pueden cambiar esta configuración.'}
        </Text>

        <Section title="Disponibilidad">
          {members.map((m, i) => {
            const me = m.user_id === user?.id;
            return (
              <View
                key={m.user_id}
                style={[
                  styles.member,
                  i < members.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                ]}>
                <Avatar name={nameOf(m)} uri={m.avatar_url} size={34} />
                <Text style={styles.flex} numberOfLines={1}>
                  {nameOf(m)}
                  {me ? ' (tú)' : ''}
                </Text>
                {me ? (
                  <Switch
                    value={m.available}
                    onValueChange={(v) => availability.mutate(v, { onError: fail })}
                    trackColor={{ true: colors.primary }}
                    accessibilityLabel="Disponible"
                  />
                ) : (
                  <View style={styles.status}>
                    <View style={[styles.dot, { backgroundColor: m.available ? colors.primary : colors.textMuted }]} />
                    <Text variant="caption" muted>
                      {m.available ? 'Disponible' : 'No disponible'}
                    </Text>
                  </View>
                )}
              </View>
            );
          })}
        </Section>
        <Text variant="caption" muted style={styles.help}>
          Solo las personas disponibles reciben conversaciones automáticas. Cada persona cambia la suya.
        </Text>

        <Section title="Grupos">
          {teams.length === 0 ? (
            <Text muted style={styles.inner}>
              Aún no hay grupos.
            </Text>
          ) : (
            teams.map((t, i) => {
              const ids = t.member_ids ?? [];
              const available = ids.filter((id) => byId.get(id)?.available).length;
              return (
                <Pressable
                  key={t.id}
                  disabled={!isAdmin}
                  onPress={() =>
                    setDraft({ id: t.id, name: t.name, description: t.description ?? '', member_ids: [...ids] })
                  }
                  style={({ pressed }) => [
                    styles.member,
                    i < teams.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.border,
                    },
                    pressed && { backgroundColor: colors.surfaceAlt },
                  ]}>
                  <View style={styles.flex}>
                    <Text variant="label">{t.name}</Text>
                    <Text variant="caption" muted numberOfLines={2}>
                      {[`${ids.length} miembros`, `${available} disponibles`, t.description]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  {isAdmin ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
                </Pressable>
              );
            })
          )}
        </Section>

        <Sheet visible={picker === 'mode'} onClose={() => setPicker(null)} title="Asignación automática">
          <SheetOption
            label="Desactivada"
            selected={s.auto_assign === 'off'}
            onPress={() => setSetting({ auto_assign: 'off' })}
          />
          <SheetOption
            label="Por turnos (round robin)"
            description="Reparte las conversaciones nuevas entre las personas disponibles."
            selected={s.auto_assign === 'round_robin'}
            onPress={() => setSetting({ auto_assign: 'round_robin' })}
          />
        </Sheet>

        <Sheet visible={picker === 'team'} onClose={() => setPicker(null)} title="Grupo que recibe las conversaciones">
          <SheetOption
            label="Todos los miembros"
            selected={!s.default_team_id}
            onPress={() => setSetting({ default_team_id: null })}
          />
          {teams.map((t) => (
            <SheetOption
              key={t.id}
              label={t.name}
              selected={s.default_team_id === t.id}
              onPress={() => setSetting({ default_team_id: t.id })}
            />
          ))}
        </Sheet>

        <Sheet
          visible={!!draft}
          onClose={() => setDraft(null)}
          title={draft?.id ? 'Editar grupo' : 'Nuevo grupo'}
          footer={
            draft ? (
              <View style={styles.footer}>
                <Button
                  title="Guardar"
                  disabled={!draft.name.trim()}
                  loading={saveTeam.isPending}
                  onPress={() =>
                    saveTeam.mutate(
                      { ...draft, name: draft.name.trim(), description: draft.description.trim() },
                      { onSuccess: () => setDraft(null), onError: fail },
                    )
                  }
                />
                {draft.id ? (
                  <Button
                    title="Eliminar grupo"
                    variant="danger"
                    onPress={() => confirmDelete(draft.id!, draft.name)}
                  />
                ) : null}
              </View>
            ) : undefined
          }>
          {draft ? (
            <View style={styles.form}>
              <TextField
                label="Nombre"
                value={draft.name}
                onChangeText={(v) => setDraft({ ...draft, name: v })}
                placeholder="Ej.: Ventas"
                maxLength={100}
              />
              <TextField
                label="Descripción (opcional)"
                value={draft.description}
                onChangeText={(v) => setDraft({ ...draft, description: v })}
                maxLength={300}
              />
              <View>
                <Text variant="label" muted>
                  Miembros
                </Text>
                {members.map((m) => {
                  const on = draft.member_ids.includes(m.user_id);
                  return (
                    <SheetOption
                      key={m.user_id}
                      multi
                      label={nameOf(m)}
                      selected={on}
                      onPress={() =>
                        setDraft({
                          ...draft,
                          member_ids: on
                            ? draft.member_ids.filter((x) => x !== m.user_id)
                            : [...draft.member_ids, m.user_id],
                        })
                      }
                    />
                  );
                })}
              </View>
            </View>
          ) : null}
        </Sheet>
      </ScrollView>
      {isAdmin ? (
        <Fab icon="add" label="Nuevo grupo" onPress={() => setDraft({ name: '', description: '', member_ids: [] })} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 12, paddingBottom: 100 },
  help: { paddingHorizontal: 4, marginBottom: 8 },
  inner: { paddingHorizontal: 14, paddingVertical: 12 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  form: { gap: 14, paddingHorizontal: 8 },
  footer: { gap: 8 },
});
