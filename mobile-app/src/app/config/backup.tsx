import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Button } from '@/components/ui/button';
import { DateTimeField } from '@/components/ui/datetime-field';
import { Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { downloadAndShare } from '@/lib/download';
import { useTheme } from '@/theme';

const DATASETS = [
  { key: 'conversations', label: 'Conversaciones' },
  { key: 'contacts', label: 'Contactos' },
  { key: 'products', label: 'Productos' },
  { key: 'automations', label: 'Automatizaciones' },
  { key: 'templates', label: 'Plantillas de WhatsApp' },
] as const;
type Dataset = (typeof DATASETS)[number]['key'];

/** Web Ajustes › Respaldo (admins): ZIP of CSV files, saved or shared from the phone. */
export default function BackupScreen() {
  const { colors } = useTheme();
  const [picked, setPicked] = useState<Dataset[]>(DATASETS.map((d) => d.key));
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);

  const withConversations = picked.includes('conversations');
  const badRange = withConversations && !!from && !!to && from > to;

  async function download() {
    const params = new URLSearchParams({ datasets: picked.join(','), lang: 'es' });
    if (withConversations) {
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (internal) params.set('internal', '1');
    }
    setBusy(true);
    try {
      await downloadAndShare(`/api/backup?${params.toString()}`, {
        mimeType: 'application/zip',
        title: 'Respaldo de Whasalia',
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      Alert.alert(
        'No pudimos generar el respaldo',
        msg.includes('429')
          ? 'Ya descargaste varios respaldos en la última hora. Intenta de nuevo más tarde.'
          : 'Intenta de nuevo.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text muted>
        Descarga un archivo ZIP con lo que elijas. Los datos van en archivos CSV que se abren en Excel o Google Sheets.
      </Text>

      <Section title="Qué incluir">
        {DATASETS.map((d, i) => {
          const on = picked.includes(d.key);
          return (
            <Pressable
              key={d.key}
              onPress={() => setPicked((p) => (on ? p.filter((x) => x !== d.key) : [...p, d.key]))}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={[
                styles.check,
                i < DATASETS.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                },
              ]}>
              <Ionicons
                name={on ? 'checkbox' : 'square-outline'}
                size={22}
                color={on ? colors.primary : colors.textMuted}
              />
              <Text>{d.label}</Text>
            </Pressable>
          );
        })}
      </Section>
      {picked.length === 0 ? (
        <Text variant="caption" color={colors.danger}>
          Elige al menos una cosa para incluir.
        </Text>
      ) : null}

      {withConversations ? (
        <Section title="Opciones de las conversaciones">
          <View style={styles.form}>
            <DateTimeField label="Desde" mode="date" value={from} onChange={setFrom} />
            <DateTimeField label="Hasta" mode="date" value={to} onChange={setTo} />
            {from || to ? (
              <Button
                title="Quitar fechas"
                variant="ghost"
                onPress={() => {
                  setFrom('');
                  setTo('');
                }}
              />
            ) : null}
            <Text variant="caption" muted>
              Deja las fechas vacías para descargar todo el historial. Las fechas usan la zona horaria de tu negocio.
            </Text>
            {badRange ? (
              <Text variant="caption" color={colors.danger}>
                Revisa las fechas: «Desde» no puede ser después de «Hasta».
              </Text>
            ) : null}
            <View style={styles.switchRow}>
              <Text style={styles.flex}>Incluir notas internas del equipo</Text>
              <Switch value={internal} onValueChange={setInternal} trackColor={{ true: colors.primary }} />
            </View>
          </View>
        </Section>
      ) : null}

      <Button
        title={busy ? 'Preparando…' : 'Descargar respaldo'}
        onPress={download}
        loading={busy}
        disabled={picked.length === 0 || badRange}
      />
      {withConversations ? (
        <Text variant="caption" muted>
          En las conversaciones, los archivos (fotos, audios, documentos) van como enlace; para abrirlos hay que haber
          iniciado sesión en Whasalia.
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  form: { padding: 14, gap: 12 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
