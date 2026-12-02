import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';

import { useNow } from '@/hooks/use-now';
import { ApiError } from '@/lib/api';
import { PRIORITY_ORDER, priorityOf } from '@/lib/inbox/priority';
import { memberName, PRIORITY_COLORS, PRIORITY_LABELS, STATUS_LABELS } from '@/lib/labels';
import {
  useConversationTag,
  useDirectory,
  usePatchConversation,
  useTags,
  useTeams,
  useTransfer,
  type ConversationPatch,
} from '@/lib/queries';
import type { Conversation } from '@/lib/types';
import { useSession } from '@/providers/session';
import { fonts, radius, useTheme } from '@/theme';

import { Avatar } from './ui/avatar';
import { Sheet, SheetOption } from './ui/sheet';
import { Text } from './ui/text';

export type ActionSheet = 'menu' | 'assign' | 'priority' | 'status' | 'ai' | 'tags' | null;

function failMessage(err: unknown) {
  Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión e inténtalo de nuevo.');
}

/** Who / what the conversation is with, in words. */
export function useAssignmentLabel(c: Conversation | undefined) {
  const directory = useDirectory();
  const teams = useTeams();
  const { user } = useSession();
  if (!c) return { person: '', team: '', ai: '' };
  const m = directory.data?.members.find((x) => x.user_id === c.assigned_agent_id);
  const person = !c.assigned_agent_id ? 'Sin asignar' : c.assigned_agent_id === user?.id ? 'Tú' : memberName(m);
  const team = teams.data?.find((t) => t.id === c.team_id)?.name ?? '';
  const ai = directory.data?.agents.find((a) => a.id === c.ai_agent_id)?.name ?? '';
  return { person, team, ai };
}

/**
 * Conversation actions (assign, transfer, status, priority, AI agent, tags)
 * as bottom sheets; `sheet` picks which one is open.
 */
export function ConversationActions({
  conversation: c,
  sheet,
  onSheet,
  onOpenDetails,
}: {
  conversation: Conversation;
  sheet: ActionSheet;
  onSheet: (s: ActionSheet) => void;
  onOpenDetails?: () => void;
}) {
  const { colors } = useTheme();
  const { user } = useSession();
  const directory = useDirectory();
  const teams = useTeams();
  const tags = useTags();
  const patch = usePatchConversation(c.id);
  const transfer = useTransfer(c.id);
  const tag = useConversationTag(c.id);
  const [reason, setReason] = useState('');
  const close = () => onSheet(null);

  const run = (p: ConversationPatch) => {
    close();
    patch.mutate(p, { onError: failMessage });
  };

  const now = useNow();
  const aiPaused = !!c.ai_paused_until && new Date(c.ai_paused_until).getTime() > now;
  const resolved = c.status === 'closed';
  const mine = !!user && c.assigned_agent_id === user.id;
  const applied = new Set((c.conversation_tags ?? []).map((t) => t.tag_id));

  return (
    <>
      <Sheet visible={sheet === 'menu'} onClose={close} title="Conversación">
        {onOpenDetails ? (
          <SheetOption
            label="Ver contacto y CRM"
            description="Datos, etiquetas, notas, pedidos, negocios y tareas"
            icon={<Icon name="person-circle-outline" />}
            onPress={() => {
              close();
              onOpenDetails();
            }}
          />
        ) : null}
        {!mine && user ? (
          <SheetOption
            label="Asignarme"
            icon={<Icon name="hand-left-outline" />}
            onPress={() => run({ assigned_agent_id: user.id })}
          />
        ) : null}
        <SheetOption
          label="Asignar o transferir…"
          icon={<Icon name="swap-horizontal-outline" />}
          onPress={() => onSheet('assign')}
        />
        {c.ai_agent_id || aiPaused ? (
          aiPaused ? (
            <SheetOption
              label="Reactivar el agente IA"
              description="Vuelve a responder solo"
              icon={<Icon name="sparkles-outline" />}
              onPress={() => run({ ai_paused_until: 'resume' })}
            />
          ) : (
            <SheetOption
              label="Tomar el control"
              description="El agente IA se pausa 12 h y la conversación queda a tu nombre"
              icon={<Icon name="pause-circle-outline" />}
              onPress={() => run({ ai_paused_until: 'pause' })}
            />
          )
        ) : null}
        <SheetOption label="Prioridad…" icon={<Icon name="flag-outline" />} onPress={() => onSheet('priority')} />
        <SheetOption label="Etiquetas…" icon={<Icon name="pricetags-outline" />} onPress={() => onSheet('tags')} />
        <SheetOption
          label={resolved ? 'Reabrir' : 'Marcar como resuelta'}
          icon={<Icon name={resolved ? 'refresh-outline' : 'checkmark-done-outline'} />}
          onPress={() => run({ status: resolved ? 'open' : 'closed' })}
        />
      </Sheet>

      <Sheet visible={sheet === 'status'} onClose={close} title="Estado">
        {(['open', 'pending', 'closed'] as const).map((s) => (
          <SheetOption key={s} label={STATUS_LABELS[s]} selected={c.status === s} onPress={() => run({ status: s })} />
        ))}
      </Sheet>

      <Sheet visible={sheet === 'priority'} onClose={close} title="Prioridad">
        {PRIORITY_ORDER.map((p) => (
          <SheetOption
            key={p}
            label={PRIORITY_LABELS[p]}
            icon={<View style={[styles.dot, { backgroundColor: PRIORITY_COLORS[p] }]} />}
            selected={priorityOf(c.priority) === p}
            onPress={() => run({ priority: p })}
          />
        ))}
      </Sheet>

      <Sheet visible={sheet === 'ai'} onClose={close} title="Agente IA">
        <SheetOption label="Sin agente IA" selected={!c.ai_agent_id} onPress={() => run({ ai_agent_id: null })} />
        {(directory.data?.agents ?? [])
          .filter((a) => a.enabled)
          .map((a) => (
            <SheetOption
              key={a.id}
              label={a.name}
              icon={<Icon name="sparkles-outline" />}
              selected={c.ai_agent_id === a.id}
              onPress={() => run({ ai_agent_id: a.id })}
            />
          ))}
      </Sheet>

      <Sheet visible={sheet === 'assign'} onClose={close} title="Asignar o transferir">
        <View style={styles.reasonBox}>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Motivo de la transferencia (opcional)"
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            style={[styles.reason, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
            maxLength={500}
            accessibilityLabel="Motivo de la transferencia"
          />
        </View>
        <Text variant="label" muted style={styles.group}>
          PERSONAS
        </Text>
        <SheetOption
          label="Sin asignar"
          selected={!c.assigned_agent_id}
          onPress={() => run({ assigned_agent_id: null })}
        />
        {(directory.data?.members ?? []).map((m) => (
          <SheetOption
            key={m.user_id}
            label={m.user_id === user?.id ? `${memberName(m)} (tú)` : memberName(m)}
            description={m.email}
            icon={<Avatar name={memberName(m)} uri={m.avatar_url} size={32} />}
            selected={c.assigned_agent_id === m.user_id}
            onPress={() => {
              close();
              const r = reason.trim();
              setReason('');
              // A reason → a real transfer (shows in the timeline and notifies); otherwise a plain assignment.
              if (r) transfer.mutate({ to_user_id: m.user_id, reason: r }, { onError: failMessage });
              else patch.mutate({ assigned_agent_id: m.user_id }, { onError: failMessage });
            }}
          />
        ))}
        {teams.data?.length ? (
          <>
            <Text variant="label" muted style={styles.group}>
              EQUIPOS (SE REPARTE ENTRE SUS MIEMBROS)
            </Text>
            {teams.data.map((t) => (
              <SheetOption
                key={t.id}
                label={t.name}
                description={t.description}
                icon={<Icon name="people-outline" />}
                selected={c.team_id === t.id}
                onPress={() => {
                  close();
                  const r = reason.trim();
                  setReason('');
                  transfer.mutate({ team_id: t.id, reason: r || undefined }, { onError: failMessage });
                }}
              />
            ))}
          </>
        ) : null}
        {directory.data?.agents.some((a) => a.enabled) ? (
          <>
            <Text variant="label" muted style={styles.group}>
              AGENTE IA
            </Text>
            <SheetOption
              label="Elegir agente IA…"
              icon={<Icon name="sparkles-outline" />}
              onPress={() => onSheet('ai')}
            />
          </>
        ) : null}
      </Sheet>

      <Sheet visible={sheet === 'tags'} onClose={close} title="Etiquetas de la conversación">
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
              onPress={() => tag.mutate({ tagId: t.id, on: !applied.has(t.id) }, { onError: failMessage })}
            />
          ))
        )}
      </Sheet>
    </>
  );
}

function Icon({ name }: { name: keyof typeof Ionicons.glyphMap }) {
  const { colors } = useTheme();
  return <Ionicons name={name} size={22} color={colors.primary} />;
}

const styles = StyleSheet.create({
  dot: { width: 12, height: 12, borderRadius: 6 },
  group: { paddingHorizontal: 10, paddingTop: 12, paddingBottom: 2 },
  pad: { padding: 16 },
  reasonBox: { paddingHorizontal: 8, paddingBottom: 4 },
  reason: {
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
});
