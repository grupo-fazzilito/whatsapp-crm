import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Segmented } from '@/components/ui/segmented';
import { Text } from '@/components/ui/text';
import type { AgentFull } from '@/lib/agents';
import { api, ApiError } from '@/lib/api';
import type { PlaygroundReply, PreviewMessage } from '@/lib/settings-queries';
import { fonts, radius, useTheme } from '@/theme';

type Channel = 'whatsapp' | 'instagram' | 'messenger' | 'webchat';
type Turn =
  | { role: 'user'; text: string }
  | {
      role: 'assistant';
      reply: string;
      messages: PreviewMessage[];
      handover: boolean;
      transferTo: string | null;
      catalogSearch: string | null;
    };

const NOTES: Record<Channel, string> = {
  whatsapp: 'Así lo verá el cliente en WhatsApp.',
  instagram: 'Instagram no muestra negritas y corta los mensajes en 1.000 caracteres.',
  messenger:
    'Messenger no muestra negritas; las fotos llegan sin texto, así que el nombre y precio van en un mensaje aparte.',
  webchat: 'Así se verá en el chat de tu sitio web.',
};

/** Web agent › Probar (admins): one model turn of the saved agent, nothing is sent or stored. */
export function AgentTest({ agent }: { agent: AgentFull }) {
  const { colors } = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [credits, setCredits] = useState<PlaygroundReply['credits'] | null>(null);

  async function send() {
    const message = text.trim();
    if (!message || busy) return;
    const next: Turn[] = [...turns, { role: 'user', text: message }];
    setTurns(next);
    setText('');
    setBusy(true);
    setError(null);
    try {
      const res = await api<PlaygroundReply>(`/api/agents/${agent.id}/playground`, {
        method: 'POST',
        body: {
          channel,
          draft,
          turns: next.map((x) =>
            x.role === 'user' ? { role: 'user', content: x.text } : { role: 'assistant', content: x.reply || '…' },
          ),
        },
      });
      setTurns([
        ...next,
        {
          role: 'assistant',
          reply: res.reply ?? '',
          messages: res.messages ?? [],
          handover: !!res.handover,
          transferTo: res.transferTo?.name ?? null,
          catalogSearch: res.catalogSearch ?? null,
        },
      ]);
      setDraft(res.draft ?? {});
      if (res.credits) setCredits(res.credits);
    } catch (e) {
      const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
      setError(
        e instanceof ApiError && e.status === 402
          ? 'No tienes tokens para probar el agente.'
          : code === 'llm_unavailable'
            ? 'No hay un proveedor de IA configurado en la plataforma.'
            : 'El agente no pudo responder. Intenta de nuevo.',
      );
      setTurns(turns);
      setText(message);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setTurns([]);
    setDraft({});
    setError(null);
  }

  const bubble = (mine: boolean) => [
    styles.bubble,
    mine
      ? { alignSelf: 'flex-end' as const, backgroundColor: colors.primary }
      : {
          alignSelf: 'flex-start' as const,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
        },
  ];

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={100}>
      <View style={styles.top}>
        <Segmented
          value={channel}
          onChange={setChannel}
          options={[
            { value: 'whatsapp', label: 'WhatsApp' },
            { value: 'instagram', label: 'Instagram' },
            { value: 'messenger', label: 'Messenger' },
            { value: 'webchat', label: 'Web' },
          ]}
        />
        <View style={styles.row}>
          <Text variant="caption" muted style={styles.flex}>
            {NOTES[channel]}
          </Text>
          {turns.length ? (
            <Pressable onPress={reset} accessibilityRole="button" hitSlop={8} style={styles.row}>
              <Ionicons name="refresh" size={14} color={colors.primary} />
              <Text variant="caption" color={colors.primary}>
                Nueva conversación
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={styles.chat}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {turns.length === 0 ? (
          <Text muted style={styles.center}>
            Escribe una pregunta que te haría un cliente para ver cómo responde.
          </Text>
        ) : null}
        {turns.map((t, i) =>
          t.role === 'user' ? (
            <View key={i} style={bubble(true)}>
              <Text color="#fff">{t.text}</Text>
            </View>
          ) : (
            <View key={i} style={styles.agentTurn}>
              {(t.messages.length ? t.messages : [{ type: 'text', text: t.reply }]).map((m, j) => (
                <PreviewBubble key={j} m={m} style={bubble(false)} />
              ))}
              {t.catalogSearch ? <Note icon="search" text={`Buscó en el catálogo: ${t.catalogSearch}`} /> : null}
              {t.handover ? (
                <Note icon="person" text="El agente pasaría la conversación a una persona del equipo." />
              ) : null}
              {t.transferTo ? (
                <Note icon="swap-horizontal" text={`El agente pasaría la conversación a ${t.transferTo}.`} />
              ) : null}
            </View>
          ),
        )}
        {busy ? (
          <Text variant="caption" muted>
            Escribiendo…
          </Text>
        ) : null}
        {error ? (
          <Text variant="caption" color={colors.danger}>
            {error}
          </Text>
        ) : null}
      </ScrollView>

      <View style={[styles.composer, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
        {credits ? (
          <Text variant="caption" muted>
            {credits.free
              ? 'Probar el agente es gratis e ilimitado con tu plan mensual.'
              : `Cada mensaje de prueba usa ${credits.cost} token(s) · Saldo: ${credits.balance.toLocaleString('es-PE')}`}
          </Text>
        ) : null}
        <View style={styles.row}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Escribe un mensaje…"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Mensaje de prueba"
            multiline
            style={[
              styles.input,
              { color: colors.text, backgroundColor: colors.background, borderColor: colors.border },
            ]}
          />
          <Pressable
            onPress={send}
            disabled={busy || !text.trim()}
            accessibilityRole="button"
            accessibilityLabel="Enviar"
            style={[styles.send, { backgroundColor: colors.primary, opacity: busy || !text.trim() ? 0.5 : 1 }]}>
            <Ionicons name="send" size={18} color="#fff" />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function PreviewBubble({ m, style }: { m: PreviewMessage; style: object[] }) {
  const { colors } = useTheme();
  const options = m.options ?? m.sections?.flatMap((s) => s.options) ?? [];
  const body = m.text ?? m.caption ?? (m.type === 'location' ? [m.name, m.address].filter(Boolean).join('\n') : '');
  return (
    <View style={style}>
      {m.type === 'media' && m.mediaType === 'image' && m.url ? (
        <Image source={{ uri: m.url }} style={styles.image} contentFit="cover" accessibilityLabel="Imagen" />
      ) : m.type === 'media' ? (
        <Text variant="caption" muted>
          📎 {m.mediaType === 'document' ? 'Documento' : m.mediaType === 'video' ? 'Video' : 'Archivo'}
        </Text>
      ) : null}
      {body ? <Text>{body}</Text> : null}
      {m.cards?.map((c, k) => (
        <Text key={k} variant="caption" muted>
          • {c.title ?? c.text ?? c.body}
        </Text>
      ))}
      {options.length ? (
        <View style={styles.options}>
          {options.map((o, k) => (
            <View key={k} style={[styles.option, { borderColor: colors.primary }]}>
              <Text variant="caption" color={colors.primary} style={styles.bold}>
                {o.title}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Note({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={12} color={colors.textMuted} />
      <Text variant="caption" muted style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center', marginTop: 24 },
  bold: { fontFamily: fonts.semibold },
  top: { padding: 16, paddingBottom: 8, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chat: { padding: 16, gap: 8 },
  agentTurn: { gap: 6 },
  bubble: { maxWidth: '85%', borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
  image: { width: 200, height: 200, borderRadius: radius.md },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  composer: { borderTopWidth: StyleSheet.hairlineWidth, padding: 10, gap: 6 },
  input: {
    flex: 1,
    maxHeight: 120,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: fonts.regular,
  },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
