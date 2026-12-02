import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { PickerRow } from '@/components/picker-row';
import { Button } from '@/components/ui/button';
import { ChannelIcon } from '@/components/ui/channel-icon';
import { Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import {
  AGENT_MODELS,
  AGENT_SKILLS,
  AGENT_TONES,
  draftToBody,
  LANGUAGE_LABELS,
  parseKeywords,
  SKILL_LABELS,
  skillAvailable,
  toDraft,
  TONE_LABELS,
  type AgentDraft,
  type AgentFull,
  type AgentLanguage,
} from '@/lib/agents';
import { ApiError } from '@/lib/api';
import { useAgents, useDirectory } from '@/lib/queries';
import { useAssignChannelAgent, useDeleteAgent, usePatchAgent, useTeamsData } from '@/lib/settings-queries';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

const fail = (e: unknown) =>
  Alert.alert('No se pudo guardar', e instanceof ApiError ? e.message : 'Revisa tu conexión e inténtalo de nuevo.');

/** Web agent › Configuración: every field of the web editor, channels it answers, delete (admins). */
export function AgentSettings({ agent, readOnly }: { agent: AgentFull; readOnly: boolean }) {
  const { colors } = useTheme();
  const { modules } = useSession();
  const all = useAgents();
  const directory = useDirectory();
  const people = useTeamsData();
  const patch = usePatchAgent(agent.id);
  const remove = useDeleteAgent();
  const assign = useAssignChannelAgent();
  const [d, setD] = useState<AgentDraft>(() => toDraft(agent));
  const [keywords, setKeywords] = useState(agent.escalation_keywords.join(', '));

  const set = <K extends keyof AgentDraft>(k: K, v: AgentDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const others = (all.data ?? []).filter((a) => a.id !== agent.id);
  const isRouter = d.skills.includes('router');
  const skills = AGENT_SKILLS.filter((s) => skillAvailable(s, modules) || d.skills.includes(s));

  function toggleSkill(s: string) {
    set('skills', d.skills.includes(s) ? d.skills.filter((x) => x !== s) : [...d.skills, s]);
  }

  function save() {
    if (!d.name.trim()) return Alert.alert('Falta el nombre', 'Ponle un nombre al agente.');
    const body = draftToBody(
      { ...d, escalation_keywords: parseKeywords(keywords) },
      others.map((a) => a.id),
    );
    patch.mutate(body, { onSuccess: () => Alert.alert('Guardado', 'Los cambios ya están activos.'), onError: fail });
  }

  function confirmDelete() {
    Alert.alert('Eliminar agente', `¿Eliminar a ${agent.name}? Deja de responder en todos sus canales.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => remove.mutate(agent.id, { onSuccess: () => router.back(), onError: fail }),
      },
    ]);
  }

  function toggleChannel(c: { id: string; name: string; ai_agent_id: string | null }, on: boolean) {
    const go = () =>
      assign.mutate({ channelId: c.id, agentId: on ? agent.id : null, current: agent.id }, { onError: fail });
    const other = on && c.ai_agent_id && c.ai_agent_id !== agent.id ? others.find((a) => a.id === c.ai_agent_id) : null;
    if (other)
      Alert.alert(
        'Cambiar agente del canal',
        `${c.name} lo atiende ${other.name}. ¿Quieres que lo atienda ${agent.name}?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Cambiar', onPress: go },
        ],
      );
    else go();
  }

  const handoverValue =
    d.handover_mode === 'member' && d.handover_user_id
      ? `m:${d.handover_user_id}`
      : d.handover_mode === 'team' && d.handover_team_id
        ? `t:${d.handover_team_id}`
        : 'auto';
  const handoverOptions = [
    { value: 'auto', label: 'Reparto automático (o avisar a todos los disponibles)' },
    ...(people.data?.teams ?? []).map((t) => ({ value: `t:${t.id}`, label: t.name, description: 'Grupo de atención' })),
    ...(people.data?.members ?? []).map((m) => ({
      value: `m:${m.user_id}`,
      label: m.full_name || m.email,
      description: 'Persona',
    })),
  ];

  const channels = directory.data?.channels ?? [];

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Section title="Responde en">
          {channels.length === 0 ? (
            <Text muted style={styles.pad}>
              Aún no tienes canales conectados.
            </Text>
          ) : (
            channels.map((c, i) => (
              <View
                key={c.id}
                style={[
                  styles.channel,
                  i < channels.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                ]}>
                <ChannelIcon type={c.type} />
                <View style={styles.flex}>
                  <Text numberOfLines={1}>{c.name}</Text>
                  {c.display_handle ? (
                    <Text variant="caption" muted numberOfLines={1}>
                      {c.display_handle}
                    </Text>
                  ) : null}
                </View>
                <Switch
                  value={c.ai_agent_id === agent.id}
                  disabled={readOnly || assign.isPending}
                  onValueChange={(v) => toggleChannel(c, v)}
                  trackColor={{ true: colors.primary }}
                  accessibilityLabel={`${agent.name} responde en ${c.name}`}
                />
              </View>
            ))
          )}
        </Section>

        <Section title="General">
          <View style={styles.form}>
            <TextField
              label="Nombre"
              value={d.name}
              onChangeText={(v) => set('name', v)}
              maxLength={80}
              placeholder="Ej. Sofía"
              editable={!readOnly}
            />
            <SwitchLine label="Activo" value={d.enabled} onChange={(v) => set('enabled', v)} disabled={readOnly} />
            <TextField
              label="Qué atiende este agente"
              value={d.description ?? ''}
              onChangeText={(v) => set('description', v)}
              placeholder="Ej. Dudas sobre productos, precios, stock y recomendaciones de compra."
              multiline
              maxLength={500}
              editable={!readOnly}
            />
            <Help text="Lo usan el recepcionista y las transferencias para decidir a quién pasar la conversación." />
            <TextField
              label="Personalidad"
              value={d.persona ?? ''}
              onChangeText={(v) => set('persona', v)}
              placeholder="Ej. Sofía, recepcionista amable de la barbería. Usa emojis con moderación."
              multiline
              maxLength={2000}
              editable={!readOnly}
            />
          </View>
          <PickerRow
            label="Tono"
            value={d.tone as (typeof AGENT_TONES)[number]}
            options={AGENT_TONES.map((t) => ({ value: t, label: TONE_LABELS[t] }))}
            onChange={(v) => set('tone', v)}
            disabled={readOnly}
          />
          <PickerRow
            label="Idioma"
            value={d.language}
            options={(Object.keys(LANGUAGE_LABELS) as AgentLanguage[]).map((l) => ({
              value: l,
              label: LANGUAGE_LABELS[l],
            }))}
            onChange={(v) => set('language', v)}
            disabled={readOnly}
          />
          <PickerRow
            label="Modelo de IA"
            value={d.model ?? ''}
            options={[
              ...AGENT_MODELS,
              ...(d.model && !AGENT_MODELS.some((m) => m.value === d.model)
                ? [{ value: d.model, label: d.model }]
                : []),
            ]}
            onChange={(v) => set('model', v || null)}
            disabled={readOnly}
            last
          />
        </Section>
        <Help text="Si el proveedor elegido no está configurado o falla, se usa otro disponible." />

        <Section title="Instrucciones">
          <View style={styles.form}>
            <TextField
              label="Instrucciones"
              value={d.instructions ?? ''}
              onChangeText={(v) => set('instructions', v)}
              placeholder={
                'Qué debe hacer y qué no. Ej.:\n- Ofrece siempre el paquete de corte + barba.\n- Nunca prometas descuentos.'
              }
              multiline
              textAlignVertical="top"
              style={styles.area}
              maxLength={8000}
              editable={!readOnly}
            />
            <Help text="La información del negocio (servicios, horarios, preguntas frecuentes) se agrega automáticamente; aquí escribe las reglas propias de este agente." />
          </View>
        </Section>

        <Section title="Habilidades">
          <View style={[styles.form, styles.chips]}>
            {skills.map((s) => (
              <Chip
                key={s}
                label={SKILL_LABELS[s]}
                on={d.skills.includes(s)}
                onPress={() => toggleSkill(s)}
                disabled={readOnly}
              />
            ))}
          </View>
        </Section>

        <Section title="Puede transferir a">
          <View style={styles.form}>
            {others.length === 0 ? (
              <Text muted>Crea otro agente para poder transferirle conversaciones.</Text>
            ) : (
              <View style={styles.chips}>
                {others.map((a) => (
                  <Chip
                    key={a.id}
                    label={a.enabled ? a.name : `${a.name} (inactivo)`}
                    on={d.transfer_agent_ids.includes(a.id)}
                    disabled={readOnly}
                    onPress={() =>
                      set(
                        'transfer_agent_ids',
                        d.transfer_agent_ids.includes(a.id)
                          ? d.transfer_agent_ids.filter((x) => x !== a.id)
                          : [...d.transfer_agent_ids, a.id],
                      )
                    }
                  />
                ))}
              </View>
            )}
            <Help
              text={`Si el cliente pregunta por algo que atiende otro agente, le pasa la conversación y ese agente responde de inmediato. ${
                isRouter
                  ? 'Si no eliges ninguno, el recepcionista puede transferir a todos los agentes activos que no sean recepcionistas.'
                  : 'Si no eliges ninguno, este agente no transfiere.'
              }`}
            />
          </View>
        </Section>

        <Section title="Mensajes">
          <View style={styles.form}>
            <TextField
              label="Mensaje de bienvenida"
              value={d.greeting_message ?? ''}
              onChangeText={(v) => set('greeting_message', v)}
              placeholder="Ej. ¡Hola! Soy Sofía 😊 ¿En qué te ayudo?"
              multiline
              maxLength={1000}
              editable={!readOnly}
            />
            <SwitchLine
              label="Registrar en el CRM"
              help="Guarda los datos que da el cliente, abre y avanza su negocio en el embudo, pone etiquetas, crea tareas y deja una nota al pasar el chat a una persona. Cada acción usa tokens de IA."
              value={d.crm_actions}
              onChange={(v) => set('crm_actions', v)}
              disabled={readOnly}
            />
            <SwitchLine
              label="Solo en horario de atención"
              help="Fuera de horario envía el mensaje de abajo y deja la conversación para tu equipo."
              value={d.business_hours_only}
              onChange={(v) => set('business_hours_only', v)}
              disabled={readOnly}
            />
            <TextField
              label="Mensaje fuera de horario"
              value={d.after_hours_message ?? ''}
              onChangeText={(v) => set('after_hours_message', v)}
              placeholder="Ej. Ahora estamos cerrados; te respondemos mañana a partir de las 9:00."
              multiline
              maxLength={1000}
              editable={!readOnly}
            />
            <TextField
              label="Palabras para pasar con una persona"
              value={keywords}
              onChangeText={setKeywords}
              placeholder="Ej. humano, asesor, reclamo"
              autoCapitalize="none"
              editable={!readOnly}
            />
            <Help text="Sepáralas con comas. Si el cliente escribe alguna, el agente deja de responder y avisa a tu equipo." />
          </View>
        </Section>

        {d.skills.includes('handover') ? (
          <>
            <Section title="Pasar a una persona">
              <PickerRow
                label="Al pasar a una persona, asignar a…"
                value={handoverValue}
                options={handoverOptions}
                disabled={readOnly}
                last
                onChange={(v) => {
                  if (v.startsWith('m:'))
                    setD((x) => ({
                      ...x,
                      handover_mode: 'member',
                      handover_user_id: v.slice(2),
                      handover_team_id: null,
                    }));
                  else if (v.startsWith('t:'))
                    setD((x) => ({
                      ...x,
                      handover_mode: 'team',
                      handover_team_id: v.slice(2),
                      handover_user_id: null,
                    }));
                  else setD((x) => ({ ...x, handover_mode: 'auto', handover_user_id: null, handover_team_id: null }));
                }}
              />
            </Section>
            <Help text="Quien quede asignado recibe una notificación. Si no hay nadie asignado, se avisa a todos los disponibles y el chat aparece en «Atención requerida»." />
          </>
        ) : null}

        {readOnly ? (
          <Text variant="caption" muted style={styles.centerText}>
            Solo un administrador puede cambiar la configuración del agente.
          </Text>
        ) : (
          <View style={styles.actions}>
            <Button title="Guardar cambios" onPress={save} loading={patch.isPending} />
            <Button title="Eliminar agente" variant="danger" onPress={confirmDelete} loading={remove.isPending} />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SwitchLine({
  label,
  help,
  value,
  onChange,
  disabled,
}: {
  label: string;
  help?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.switchLine}>
      <View style={styles.flex}>
        <Text>{label}</Text>
        {help ? (
          <Text variant="caption" muted>
            {help}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.primary }}
        accessibilityLabel={label}
      />
    </View>
  );
}

function Chip({
  label,
  on,
  onPress,
  disabled,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on, disabled }}
      style={[
        styles.chip,
        {
          borderColor: on ? colors.primary : colors.border,
          backgroundColor: on ? `${colors.primary}22` : 'transparent',
        },
      ]}>
      <Text variant="label" color={on ? colors.primary : colors.text} style={on ? styles.bold : undefined}>
        {label}
      </Text>
    </Pressable>
  );
}

function Help({ text }: { text: string }) {
  return (
    <Text variant="caption" muted style={styles.help}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontFamily: fonts.semibold },
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  pad: { padding: 14 },
  form: { padding: 14, gap: 12 },
  area: { minHeight: 140 },
  help: { paddingHorizontal: 4 },
  centerText: { textAlign: 'center' },
  channel: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  switchLine: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  actions: { gap: 10 },
});
