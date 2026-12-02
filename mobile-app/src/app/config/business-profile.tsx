import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { PickerRow } from '@/components/picker-row';
import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import { COUNTRIES, CURRENCIES, timeZones } from '@/lib/countries';
import { usePatchWorkspace } from '@/lib/settings-queries';
import type { WorkspaceFull } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

const FIELDS = [
  'name',
  'business_type_detail',
  'description',
  'phone',
  'email',
  'website',
  'google_map_link',
  'address',
  'city',
  'state',
  'postal_code',
] as const;
type Draft = Record<(typeof FIELDS)[number], string> & {
  country: string;
  currency: string;
  timezone: string;
  locale: string;
};

function deviceZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function toDraft(w: WorkspaceFull | null): Draft {
  const d = Object.fromEntries(FIELDS.map((k) => [k, (w?.[k] as string | null | undefined) ?? ''])) as Draft;
  d.country = w?.country ?? '';
  d.currency = w?.currency || 'PEN';
  d.timezone = w?.timezone && w.timezone !== 'UTC' ? w.timezone : deviceZone();
  d.locale = w?.locale === 'en' ? 'en' : 'es';
  return d;
}

/** Web Configuración del negocio › Perfil: how the business presents itself (the AI reads it). */
export default function BusinessProfileScreen() {
  const { colors } = useTheme();
  const { workspace, refresh, can } = useSession();
  const readOnly = !can('admin');
  const patch = usePatchWorkspace();
  const [draft, setDraft] = useState<Draft>(() => toDraft(workspace));
  const set = (k: keyof Draft) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));
  const zones = timeZones();
  const currencies = CURRENCIES.includes(draft.currency) ? CURRENCIES : [draft.currency, ...CURRENCIES];

  function save() {
    if (!draft.name.trim()) return Alert.alert('El nombre del negocio es obligatorio.');
    const body: Record<string, unknown> = Object.fromEntries(FIELDS.map((k) => [k, draft[k].trim() || null]));
    body.name = draft.name.trim();
    Object.assign(body, {
      country: draft.country || null,
      currency: draft.currency,
      timezone: draft.timezone,
      locale: draft.locale,
    });
    patch.mutate(body, {
      onSuccess: async () => {
        await refresh();
        Alert.alert('Cambios guardados');
      },
      onError: (err) =>
        Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión.'),
    });
  }

  const field = (k: (typeof FIELDS)[number], label: string, extra: object = {}) => (
    <TextField label={label} value={draft[k]} onChangeText={set(k)} editable={!readOnly} {...extra} />
  );

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <Section title="Perfil del negocio">
          <View style={styles.form}>
            {field('name', 'Nombre del negocio', { maxLength: 120 })}
            {field('business_type_detail', 'Especialidad o giro', {
              placeholder: 'Ej. Barbería clásica, Odontología, Comida italiana',
              maxLength: 120,
            })}
            {field('description', 'Descripción (la usa la IA)', {
              multiline: true,
              style: styles.multiline,
              placeholder: 'Qué hace tu negocio, qué lo distingue, políticas importantes, formas de pago…',
            })}
            <Text variant="caption" muted>
              Tus agentes de IA leen este texto para conocer tu negocio. Sé claro y concreto.
            </Text>
          </View>
        </Section>

        <Section title="Contacto y ubicación">
          <View style={styles.form}>
            {field('phone', 'Teléfono', { keyboardType: 'phone-pad', maxLength: 40 })}
            {field('email', 'Correo', { keyboardType: 'email-address', autoCapitalize: 'none', maxLength: 160 })}
            {field('website', 'Sitio web', { autoCapitalize: 'none', placeholder: 'https://', maxLength: 300 })}
            {field('google_map_link', 'Enlace de Google Maps', { autoCapitalize: 'none', maxLength: 500 })}
            {field('address', 'Dirección', { maxLength: 300 })}
            {field('city', 'Ciudad', { maxLength: 120 })}
            {field('state', 'Estado / Provincia', { maxLength: 120 })}
            {field('postal_code', 'Código postal', { maxLength: 20 })}
          </View>
          <PickerRow
            icon="flag-outline"
            label="País"
            value={draft.country}
            disabled={readOnly}
            options={[
              { value: '', label: '—' },
              ...COUNTRIES.map((c) => ({ value: c.code as string, label: c.name as string })),
            ]}
            onChange={(code) => {
              const c = COUNTRIES.find((x) => x.code === code);
              setDraft((d) => ({ ...d, country: code, ...(c ? { currency: c.currency, timezone: c.timezone } : {}) }));
            }}
            last
          />
        </Section>

        <Section title="Región">
          <PickerRow
            icon="cash-outline"
            label="Moneda"
            value={draft.currency}
            disabled={readOnly}
            options={currencies.map((c) => ({ value: c, label: c }))}
            onChange={set('currency')}
          />
          <PickerRow
            icon="globe-outline"
            label="Zona horaria"
            value={draft.timezone}
            disabled={readOnly}
            options={(zones.includes(draft.timezone) ? zones : [draft.timezone, ...zones]).map((z) => ({
              value: z,
              label: z,
            }))}
            onChange={set('timezone')}
          />
          <PickerRow
            icon="language-outline"
            label="Idioma"
            value={draft.locale}
            disabled={readOnly}
            options={[
              { value: 'es', label: 'Español' },
              { value: 'en', label: 'English' },
            ]}
            onChange={set('locale')}
            last
          />
        </Section>
        <Text variant="caption" muted>
          Moneda para precios, zona horaria para agendar y el idioma principal del negocio.
        </Text>

        {!readOnly ? <Button title="Guardar" onPress={save} loading={patch.isPending} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 16, paddingBottom: 48 },
  form: { gap: 12, padding: 14 },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
});
