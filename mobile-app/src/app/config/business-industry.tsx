import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { SheetOption } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import { INDUSTRIES, LABEL_KEYS, LABEL_NAMES, type LabelKey } from '@/lib/industries';
import { usePatchWorkspace } from '@/lib/settings-queries';
import { NO_MODULES, PRESET_MODULES, useSession, type ModuleKey } from '@/providers/session';
import { radius, useTheme } from '@/theme';

const MODULE_KEYS: ModuleKey[] = ['bookings', 'staff', 'services', 'products', 'orders', 'triage'];
const MODULES: Record<ModuleKey, { name: string; hint: string }> = {
  bookings: { name: 'Citas y reservas', hint: 'Agenda y reservaciones por chat.' },
  staff: {
    name: 'Profesionales y agenda',
    hint: 'Personas que atienden citas, con su horario. Cada una puede conectar su propio Google Calendar.',
  },
  services: { name: 'Servicios', hint: 'Lo que ofreces, con precio y duración.' },
  products: { name: 'Productos', hint: 'Catálogo de productos.' },
  orders: { name: 'Pedidos', hint: 'Pedidos por chat (recoger o envío).' },
  triage: { name: 'Triaje de síntomas', hint: 'Preguntas previas a la consulta.' },
};

type Settings = {
  modules?: Record<string, boolean>;
  labels?: Record<string, Record<string, string>>;
  booking_capacity?: number;
};

/** Web Configuración del negocio › Industria y módulos. */
export default function BusinessIndustryScreen() {
  const { colors } = useTheme();
  const { workspace, refresh } = useSession();
  const patch = usePatchWorkspace();
  const settings = (workspace?.settings ?? {}) as Settings;
  const [industry, setIndustry] = useState(workspace?.industry || 'generic');
  const [overrides, setOverrides] = useState<Record<string, boolean>>(() => ({ ...(settings.modules ?? {}) }));
  const [labels, setLabels] = useState<Partial<Record<LabelKey, string>>>(() => ({ ...(settings.labels?.es ?? {}) }));
  const [capacity, setCapacity] = useState(String(Math.max(1, Number(settings.booking_capacity ?? 1) || 1)));

  const presetInfo = INDUSTRIES.find((i) => i.id === industry) ?? INDUSTRIES[INDUSTRIES.length - 1];
  const preset = { ...NO_MODULES, ...(PRESET_MODULES[industry] ?? PRESET_MODULES.generic) };
  const moduleOn = (k: ModuleKey) => (typeof overrides[k] === 'boolean' ? overrides[k] : preset[k]);
  const showCapacity = moduleOn('bookings') && !presetInfo.needsStaff;

  function save() {
    const modules: Record<string, boolean> = {};
    for (const k of MODULE_KEYS) if (moduleOn(k) !== preset[k]) modules[k] = moduleOn(k);
    const es = Object.fromEntries(
      Object.entries(labels)
        .filter(([, v]) => typeof v === 'string' && v.trim())
        .map(([k, v]) => [k, (v as string).trim().slice(0, 40)]),
    );
    // English labels are edited on the web; keep them as they are.
    const cleanLabels: Record<string, Record<string, string>> = {};
    if (Object.keys(es).length) cleanLabels.es = es;
    if (settings.labels?.en && Object.keys(settings.labels.en).length) cleanLabels.en = settings.labels.en;
    const settingsPatch: Settings = { modules, labels: cleanLabels };
    if (showCapacity) settingsPatch.booking_capacity = Math.min(500, Math.max(1, Math.round(Number(capacity)) || 1));
    patch.mutate(
      { industry, settings: settingsPatch },
      {
        onSuccess: async () => {
          await refresh();
          Alert.alert('Cambios guardados');
        },
        onError: (err) =>
          Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión.'),
      },
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled">
      <Section title="Tipo de negocio">
        <Text variant="caption" muted style={styles.inner}>
          Define los nombres que ve tu equipo, los módulos disponibles y cómo se comporta la IA.
        </Text>
        {INDUSTRIES.map((i) => (
          <SheetOption
            key={i.id}
            label={i.name}
            description={i.desc}
            selected={industry === i.id}
            onPress={() => {
              if (i.id === industry) return;
              setIndustry(i.id);
              // A new business type starts from its own recommended modules.
              setOverrides({});
            }}
          />
        ))}
      </Section>

      <Section title="Módulos">
        <Text variant="caption" muted style={styles.inner}>
          Al elegir el tipo de negocio se activan sus módulos recomendados. Puedes activar cualquier otro. Los módulos
          apagados se ocultan del menú y la IA no los ofrece.
        </Text>
        {MODULE_KEYS.map((k, n) => (
          <View
            key={k}
            style={[
              styles.module,
              n < MODULE_KEYS.length - 1 && {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: colors.border,
              },
            ]}>
            <View style={styles.flex}>
              <View style={styles.line}>
                <Text variant="label">{MODULES[k].name}</Text>
                {preset[k] ? (
                  <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
                    <Text variant="caption" color={colors.primary}>
                      Recomendado
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text variant="caption" muted>
                {MODULES[k].hint}
              </Text>
            </View>
            <Switch
              value={moduleOn(k)}
              onValueChange={(v) => setOverrides((o) => ({ ...o, [k]: v }))}
              trackColor={{ true: colors.primary }}
              accessibilityLabel={MODULES[k].name}
            />
          </View>
        ))}
      </Section>

      {showCapacity ? (
        <Section title="Capacidad">
          <View style={styles.form}>
            <TextField
              label={`Máximo de ${(labels.bookingPlural?.trim() || presetInfo.labels.bookingPlural).toLowerCase()} por horario`}
              value={capacity}
              onChangeText={setCapacity}
              keyboardType="number-pad"
            />
            <Text variant="caption" muted>
              Cuántas se aceptan al mismo tiempo cuando no se asigna a una persona del equipo (ej. mesas disponibles).
            </Text>
          </View>
        </Section>
      ) : null}

      <Section title="Nombres personalizados">
        <View style={styles.form}>
          <Text variant="caption" muted>
            Cambia cómo se llaman las cosas en tu negocio. Déjalo vacío para usar el nombre sugerido.
          </Text>
          {LABEL_KEYS.map((k) => (
            <TextField
              key={k}
              label={LABEL_NAMES[k]}
              value={labels[k] ?? ''}
              onChangeText={(v) => setLabels((l) => ({ ...l, [k]: v }))}
              placeholder={presetInfo.labels[k]}
              maxLength={40}
            />
          ))}
        </View>
      </Section>

      <Button title="Guardar" onPress={save} loading={patch.isPending} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 16, paddingBottom: 48 },
  inner: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  form: { gap: 12, padding: 14 },
  module: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 8, paddingVertical: 1, borderRadius: radius.pill },
});
