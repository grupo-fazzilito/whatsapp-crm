import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { MAX_TRAINING_CONTEXT, TRAINING_PLACEHOLDER, type AgentFull } from '@/lib/agents';
import { ApiError } from '@/lib/api';
import { usePatchAgent } from '@/lib/settings-queries';
import { useTheme } from '@/theme';

/** Web agent › Entrenamiento: business knowledge for this agent (admins edit). */
export function AgentTraining({ agent, readOnly }: { agent: AgentFull; readOnly: boolean }) {
  const { colors } = useTheme();
  const patch = usePatchAgent(agent.id);
  const [text, setText] = useState(agent.training_context ?? '');
  const dirty = text !== (agent.training_context ?? '');

  function save() {
    patch.mutate(
      { training_context: text.trim() ? text.trim() : null },
      {
        onSuccess: () => Alert.alert('Guardado', 'El agente ya usa este entrenamiento.'),
        onError: (e) => Alert.alert('No se pudo guardar', e instanceof ApiError ? e.message : 'Revisa tu conexión.'),
      },
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text muted>
          Escribe lo que el agente debe saber de tu negocio: políticas, envíos, pagos, garantías y preguntas frecuentes.
          Los servicios, horarios y el catálogo se agregan solos.
        </Text>
        <TextField
          label="Contexto de entrenamiento"
          value={text}
          onChangeText={(v) => setText(v.slice(0, MAX_TRAINING_CONTEXT))}
          placeholder={TRAINING_PLACEHOLDER}
          multiline
          editable={!readOnly}
          textAlignVertical="top"
          style={styles.area}
        />
        <Text variant="caption" color={text.length >= MAX_TRAINING_CONTEXT ? colors.danger : colors.textMuted}>
          {text.length.toLocaleString('es-PE')} / {MAX_TRAINING_CONTEXT.toLocaleString('es-PE')} caracteres
        </Text>
        {readOnly ? (
          <Text variant="caption" muted>
            Solo un administrador puede editar el entrenamiento.
          </Text>
        ) : (
          <View>
            <Button title="Guardar entrenamiento" onPress={save} loading={patch.isPending} disabled={!dirty} />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  area: { minHeight: 260 },
});
