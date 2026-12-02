import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Pill, Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { cleanReasons, DEFAULT_LOST_REASONS, lostReasons, MAX_LOST_REASONS, useSaveLostReasons } from '@/lib/pipelines';
import { useSession } from '@/providers/session';

/** Web "Motivos de pérdida" (admins): options shown when a deal is marked as lost. */
export function LostReasonsEditor() {
  const { workspace, refresh, can } = useSession();
  const saved = lostReasons(workspace?.settings);
  const [list, setList] = useState<string[]>(saved);
  const [input, setInput] = useState('');
  const save = useSaveLostReasons();
  if (!can('admin')) return null;

  const changed = JSON.stringify(list) !== JSON.stringify(saved);

  function add() {
    const next = cleanReasons([...list, input]);
    setList(next);
    setInput('');
  }

  function persist(reasons: string[] | null) {
    save.mutate(reasons, {
      onSuccess: () => {
        void refresh();
        if (!reasons) setList(DEFAULT_LOST_REASONS);
        Alert.alert('Motivos guardados');
      },
      onError: () => Alert.alert('No se pudieron guardar los motivos'),
    });
  }

  return (
    <Section title="Motivos de pérdida">
      <View style={styles.pad}>
        <Text variant="caption" muted>
          Opciones que se muestran al marcar un negocio como perdido.
        </Text>
        <View style={styles.wrap}>
          {list.map((r) => (
            <Pill key={r} label={r} onRemove={() => setList(list.filter((x) => x !== r))} />
          ))}
        </View>
        <TextField
          label="Nuevo motivo"
          value={input}
          onChangeText={setInput}
          onSubmitEditing={add}
          returnKeyType="done"
          maxLength={80}
        />
        <Button
          title="Agregar"
          variant="secondary"
          onPress={add}
          disabled={!input.trim() || list.length >= MAX_LOST_REASONS}
        />
        <Button
          title="Guardar motivos"
          onPress={() => persist(list)}
          disabled={!changed || !list.length}
          loading={save.isPending}
        />
        <Button
          title="Restablecer predeterminados"
          variant="ghost"
          onPress={() =>
            Alert.alert('Restablecer predeterminados', DEFAULT_LOST_REASONS.join(', '), [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Restablecer', onPress: () => persist(null) },
            ])
          }
        />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 14, gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
