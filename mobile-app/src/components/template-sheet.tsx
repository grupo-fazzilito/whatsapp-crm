import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { ApiError } from '@/lib/api';
import { useTemplates, type SendBody } from '@/lib/queries';
import type { MessageTemplate } from '@/lib/types';
import { fonts, radius, useTheme } from '@/theme';

import { Button } from './ui/button';
import { Sheet, SheetOption } from './ui/sheet';
import { Text } from './ui/text';

/** Highest {{n}} in the body = number of positional variables. */
function variableCount(body: string | null): number {
  let max = 0;
  for (const m of (body ?? '').matchAll(/\{\{\s*(\d+)\s*\}\}/g)) max = Math.max(max, Number(m[1]));
  return max;
}

function render(body: string | null, params: string[]): string {
  return (body ?? '').replace(/\{\{\s*(\d+)\s*\}\}/g, (all, n) => params[Number(n) - 1]?.trim() || all);
}

// Header media and buttons cannot be sent from the app (the send route only fills the body).
const hasMediaHeader = (t: MessageTemplate) =>
  !!t.header_type && ['image', 'video', 'document'].includes(t.header_type.toLowerCase());

/** Approved WhatsApp templates: pick one, fill its variables, send. */
export function TemplateSheet({
  visible,
  onClose,
  channelId,
  onSend,
}: {
  visible: boolean;
  onClose: () => void;
  channelId: string | null;
  onSend: (body: SendBody) => Promise<unknown>;
}) {
  const { colors } = useTheme();
  const templates = useTemplates(channelId, visible);
  const [chosen, setChosen] = useState<MessageTemplate | null>(null);
  const [params, setParams] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const count = variableCount(chosen?.body_text ?? null);
  const preview = useMemo(() => render(chosen?.body_text ?? null, params), [chosen, params]);
  const ready = !!chosen && params.slice(0, count).filter((p) => p.trim()).length === count;

  function close() {
    setChosen(null);
    setParams([]);
    setError(null);
    onClose();
  }

  async function send() {
    if (!chosen || !ready) return;
    setBusy(true);
    setError(null);
    try {
      await onSend({
        message_type: 'template',
        template_name: chosen.name,
        template_language: chosen.language ?? undefined,
        template_params: params.slice(0, count).map((p) => p.trim()),
        content_text: preview,
      });
      setChosen(null);
      setParams([]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo enviar la plantilla.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={chosen ? chosen.name : 'Plantillas de WhatsApp'}
      footer={
        chosen ? (
          <View style={styles.footer}>
            <Button title="Atrás" variant="secondary" style={styles.flex} onPress={() => setChosen(null)} />
            <Button title="Enviar" style={styles.flex} onPress={send} loading={busy} disabled={!ready} />
          </View>
        ) : undefined
      }>
      {!chosen ? (
        templates.isPending ? (
          <ActivityIndicator color={colors.primary} style={styles.pad} />
        ) : !templates.data?.length ? (
          <Text muted style={styles.pad}>
            No hay plantillas aprobadas para este número. Créalas en whasalia.com y espera la aprobación de Meta.
          </Text>
        ) : (
          templates.data.map((t) => {
            const media = hasMediaHeader(t);
            return (
              <SheetOption
                key={t.id}
                label={t.name}
                description={
                  media ? 'Lleva imagen o archivo en el encabezado: envíala desde whasalia.com.' : t.body_text
                }
                onPress={() => {
                  if (media) return;
                  setChosen(t);
                  setParams(Array(variableCount(t.body_text)).fill(''));
                }}
              />
            );
          })
        )
      ) : (
        <View style={styles.form}>
          <View style={[styles.bubble, { backgroundColor: colors.bubbleOut }]}>
            {chosen.header_type?.toLowerCase() === 'text' && chosen.header_content ? (
              <Text variant="bodyStrong" color={colors.bubbleOutText}>
                {chosen.header_content}
              </Text>
            ) : null}
            <Text color={colors.bubbleOutText}>{preview}</Text>
            {chosen.footer_text ? (
              <Text variant="caption" color={colors.bubbleOutText}>
                {chosen.footer_text}
              </Text>
            ) : null}
          </View>
          {Array.from({ length: count }, (_, i) => (
            <View key={i} style={styles.field}>
              <Text variant="label" muted>{`Variable {{${i + 1}}}`}</Text>
              <TextInput
                value={params[i] ?? ''}
                onChangeText={(v) => setParams((p) => p.map((x, j) => (j === i ? v : x)))}
                placeholder="Escribe el valor"
                placeholderTextColor={colors.textMuted}
                selectionColor={colors.primary}
                style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
                accessibilityLabel={`Variable ${i + 1}`}
              />
            </View>
          ))}
          {error ? (
            <Text variant="caption" color={colors.danger}>
              {error}
            </Text>
          ) : null}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footer: { flexDirection: 'row', gap: 10 },
  pad: { padding: 16 },
  form: { gap: 12, paddingHorizontal: 8 },
  bubble: { padding: 12, borderRadius: radius.lg, gap: 6 },
  field: { gap: 6 },
  input: {
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
});
