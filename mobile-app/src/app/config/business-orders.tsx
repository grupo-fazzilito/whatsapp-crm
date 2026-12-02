import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ApiError, uploadFile, type LocalFile } from '@/lib/api';
import { pickFile } from '@/lib/pick-file';
import {
  useDeletePaymentMethod,
  usePatchWorkspace,
  usePaymentMethods,
  useReorderPaymentMethods,
  useSavePaymentMethod,
  useTogglePaymentMethod,
  type PaymentMethod,
  type PaymentMethodType,
} from '@/lib/settings-queries';
import { useSession } from '@/providers/session';
import { radius, useTheme } from '@/theme';

type Fulfillment = 'pickup' | 'delivery' | 'dine_in';
const FULFILLMENTS: { id: Fulfillment; label: string }[] = [
  { id: 'pickup', label: 'Recojo en tienda' },
  { id: 'delivery', label: 'Delivery' },
  { id: 'dine_in', label: 'Consumo en el local' },
];
// Preset delivery options per business type (../src/lib/industries/presets.ts).
const PRESET_FULFILLMENT: Record<string, Fulfillment[]> = {
  barbershop: ['pickup'],
  spa_salon: ['pickup'],
  restaurant: ['pickup', 'delivery', 'dine_in'],
  store: ['pickup', 'delivery'],
  generic: ['pickup', 'delivery'],
};
const TYPES: { id: PaymentMethodType; label: string }[] = [
  { id: 'qr', label: 'Código QR (billetera)' },
  { id: 'bank_transfer', label: 'Transferencia bancaria' },
  { id: 'cash', label: 'Efectivo' },
  { id: 'card_on_delivery', label: 'Tarjeta contra entrega' },
  { id: 'other', label: 'Otro' },
];

const fail = (err: unknown) =>
  Alert.alert('No se pudo guardar', err instanceof ApiError ? err.message : 'Revisa tu conexión.');

/** Web Configuración del negocio › Pedidos y pagos. */
export default function BusinessOrdersScreen() {
  const { colors } = useTheme();
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled">
      <OrderSettings />
      <PaymentMethods />
    </ScrollView>
  );
}

function OrderSettings() {
  const { colors } = useTheme();
  const { workspace, refresh } = useSession();
  const patch = usePatchWorkspace();
  const raw = (workspace?.settings?.orders ?? {}) as {
    fulfillment?: Fulfillment[];
    delivery_fee?: number;
    min_order?: number;
    notify_status?: boolean;
  };
  const preset = PRESET_FULFILLMENT[workspace?.industry ?? ''] ?? [];
  const [fulfillment, setFulfillment] = useState<Fulfillment[]>(() =>
    (Array.isArray(raw.fulfillment) ? raw.fulfillment : preset.length ? preset : (['pickup'] as Fulfillment[])).filter(
      (f) => FULFILLMENTS.some((x) => x.id === f),
    ),
  );
  const [fee, setFee] = useState(String(raw.delivery_fee ?? 0));
  const [min, setMin] = useState(String(raw.min_order ?? 0));
  const [notify, setNotify] = useState(raw.notify_status !== false);
  const cur = workspace?.currency || 'PEN';

  function save() {
    if (!fulfillment.length) return Alert.alert('Habilita al menos una opción de entrega.');
    const f = Number(fee.replace(',', '.'));
    const m = Number(min.replace(',', '.'));
    if (!Number.isFinite(f) || f < 0 || !Number.isFinite(m) || m < 0)
      return Alert.alert('Los montos deben ser números positivos.');
    patch.mutate(
      {
        settings: {
          orders: {
            fulfillment: FULFILLMENTS.map((x) => x.id).filter((id) => fulfillment.includes(id)),
            delivery_fee: Math.round(f * 100) / 100,
            min_order: Math.round(m * 100) / 100,
            notify_status: notify,
          },
        },
      },
      {
        onSuccess: async () => {
          await refresh();
          Alert.alert('Cambios guardados');
        },
        onError: fail,
      },
    );
  }

  return (
    <Section title="Pedidos">
      <View style={styles.form}>
        <Text variant="caption" muted>
          Cómo reciben los clientes sus pedidos hechos por el chat.
        </Text>
        <Text variant="label" muted>
          Opciones de entrega habilitadas
        </Text>
        {FULFILLMENTS.map((f) => (
          <SheetOption
            key={f.id}
            multi
            label={f.label}
            selected={fulfillment.includes(f.id)}
            onPress={() => setFulfillment((p) => (p.includes(f.id) ? p.filter((x) => x !== f.id) : [...p, f.id]))}
          />
        ))}
        <TextField label={`Costo de delivery (${cur})`} value={fee} onChangeText={setFee} keyboardType="decimal-pad" />
        <TextField label={`Pedido mínimo (${cur})`} value={min} onChangeText={setMin} keyboardType="decimal-pad" />
        <Text variant="caption" muted>
          0 = sin mínimo.
        </Text>
        <View style={styles.line}>
          <View style={styles.flex}>
            <Text>Avisar al cliente cuando cambie el estado</Text>
            <Text variant="caption" muted>
              Se envía un mensaje en la conversación al confirmar, preparar, despachar o entregar.
            </Text>
          </View>
          <Switch value={notify} onValueChange={setNotify} trackColor={{ true: colors.primary }} />
        </View>
        <Button title="Guardar" onPress={save} loading={patch.isPending} />
      </View>
    </Section>
  );
}

function PaymentMethods() {
  const { colors } = useTheme();
  const methods = usePaymentMethods();
  const toggle = useTogglePaymentMethod();
  const reorder = useReorderPaymentMethods();
  const remove = useDeletePaymentMethod();
  const [editing, setEditing] = useState<PaymentMethod | 'new' | null>(null);
  const list = methods.data ?? [];

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    reorder.mutate(
      next.map((m) => m.id),
      { onError: fail },
    );
  };

  return (
    <Section title="Métodos de pago" action={{ label: 'Agregar', onPress: () => setEditing('new') }}>
      <Text variant="caption" muted style={styles.inner}>
        Se le muestran al cliente después de hacer su pedido. Los pagos se verifican a mano.
      </Text>
      {methods.isPending ? null : list.length === 0 ? (
        <Text muted style={styles.inner}>
          Aún no hay métodos de pago. Agrega Yape, Plin, una cuenta bancaria o efectivo.
        </Text>
      ) : (
        list.map((m, i) => (
          <View key={m.id} style={[styles.method, { borderTopColor: colors.border }]}>
            <Pressable
              onPress={() => setEditing(m)}
              style={styles.flex}
              accessibilityRole="button"
              accessibilityLabel={`Editar ${m.name}`}>
              <Text variant="label">{m.name}</Text>
              <Text variant="caption" muted>
                {TYPES.find((t) => t.id === m.type)?.label}
                {m.requires_proof ? ' · pide comprobante' : ''}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => move(i, -1)}
              disabled={i === 0}
              hitSlop={6}
              accessibilityLabel={`Subir ${m.name}`}
              style={i === 0 && styles.dim}>
              <Ionicons name="arrow-up" size={18} color={colors.textMuted} />
            </Pressable>
            <Pressable
              onPress={() => move(i, 1)}
              disabled={i === list.length - 1}
              hitSlop={6}
              accessibilityLabel={`Bajar ${m.name}`}
              style={i === list.length - 1 && styles.dim}>
              <Ionicons name="arrow-down" size={18} color={colors.textMuted} />
            </Pressable>
            <Switch
              value={m.is_active}
              onValueChange={(v) => toggle.mutate({ id: m.id, is_active: v }, { onError: fail })}
              trackColor={{ true: colors.primary }}
              accessibilityLabel={`Activar ${m.name}`}
            />
          </View>
        ))
      )}
      <MethodEditor
        method={editing === 'new' ? null : editing}
        visible={editing !== null}
        onClose={() => setEditing(null)}
        onDelete={(m) =>
          Alert.alert(
            '¿Eliminar método de pago?',
            `«${m.name}» dejará de mostrarse a los clientes. Los pedidos anteriores conservan su nombre.`,
            [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Eliminar',
                style: 'destructive',
                onPress: () => remove.mutate(m.id, { onSuccess: () => setEditing(null), onError: fail }),
              },
            ],
          )
        }
      />
    </Section>
  );
}

function MethodEditor({
  method,
  visible,
  onClose,
  onDelete,
}: {
  method: PaymentMethod | null;
  visible: boolean;
  onClose: () => void;
  onDelete: (m: PaymentMethod) => void;
}) {
  const { colors } = useTheme();
  const save = useSavePaymentMethod();
  const blank = {
    name: '',
    type: 'qr' as PaymentMethodType,
    instructions: '',
    requires_proof: true,
    is_active: true,
    qr: null as string | null,
  };
  const [form, setForm] = useState(blank);
  const [file, setFile] = useState<LocalFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [lastKey, setLastKey] = useState<string | null>(null);
  // Reset the form each time the sheet opens for another method.
  const key = visible ? (method?.id ?? 'new') : null;
  if (key !== lastKey) {
    setLastKey(key);
    if (key) {
      setFile(null);
      setForm(
        method
          ? {
              name: method.name,
              type: method.type,
              instructions: method.instructions ?? '',
              requires_proof: method.requires_proof,
              is_active: method.is_active,
              qr: method.qr_image_url,
            }
          : blank,
      );
    }
  }

  async function chooseImage() {
    try {
      const f = await pickFile('library', { imagesOnly: true });
      if (f) setFile(f);
    } catch (err) {
      Alert.alert('No se pudo abrir', err instanceof Error ? err.message : '');
    }
  }

  async function submit() {
    if (!form.name.trim()) return Alert.alert('Escribe un nombre.');
    let qr = form.qr;
    if (file) {
      setUploading(true);
      try {
        qr = (await uploadFile(file, { bucket: 'catalog', folder: 'payments' })).url;
      } catch (err) {
        setUploading(false);
        return Alert.alert('No se pudo subir la imagen', err instanceof Error ? err.message : '');
      }
      setUploading(false);
    }
    save.mutate(
      {
        id: method?.id,
        name: form.name.trim().slice(0, 60),
        type: form.type,
        instructions: form.instructions.trim() ? form.instructions.trim().slice(0, 1000) : null,
        qr_image_url: qr,
        requires_proof: form.requires_proof,
        is_active: form.is_active,
      },
      { onSuccess: onClose, onError: fail },
    );
  }

  const preview = file?.uri ?? form.qr;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={method ? 'Editar método de pago' : 'Nuevo método de pago'}
      footer={
        <View style={styles.footer}>
          <Button title="Guardar" onPress={submit} disabled={!form.name.trim()} loading={save.isPending || uploading} />
          {method ? <Button title="Eliminar" variant="danger" onPress={() => onDelete(method)} /> : null}
        </View>
      }>
      <View style={styles.form}>
        <Text variant="caption" muted>
          Todo lo que escribas aquí lo verá el cliente.
        </Text>
        <TextField
          label="Nombre"
          value={form.name}
          onChangeText={(v) => setForm({ ...form, name: v })}
          placeholder="Yape, Plin, BCP…"
          maxLength={60}
        />
        <View>
          <Text variant="label" muted>
            Tipo
          </Text>
          {TYPES.map((t) => (
            <SheetOption
              key={t.id}
              label={t.label}
              selected={form.type === t.id}
              onPress={() => setForm({ ...form, type: t.id })}
            />
          ))}
        </View>
        <TextField
          label="Instrucciones"
          value={form.instructions}
          onChangeText={(v) => setForm({ ...form, instructions: v })}
          multiline
          placeholder={'Titular: Juan Pérez\nNúmero: 987 654 321\nCCI: 002-…'}
          style={styles.multiline}
          maxLength={1000}
        />
        <View style={styles.gap}>
          <Text variant="label" muted>
            Imagen del QR
          </Text>
          {preview ? (
            <Image source={{ uri: preview }} style={[styles.qr, { borderColor: colors.border }]} contentFit="contain" />
          ) : null}
          <View style={styles.line}>
            <View style={styles.flex}>
              <Button title={preview ? 'Reemplazar' : 'Subir imagen'} variant="secondary" onPress={chooseImage} />
            </View>
            {preview ? (
              <View style={styles.flex}>
                <Button
                  title="Quitar imagen"
                  variant="ghost"
                  onPress={() => {
                    setFile(null);
                    setForm({ ...form, qr: null });
                  }}
                />
              </View>
            ) : null}
          </View>
        </View>
        <View style={styles.line}>
          <View style={styles.flex}>
            <Text>Pedir comprobante</Text>
            <Text variant="caption" muted>
              Se le pide al cliente una captura del pago para verificarlo.
            </Text>
          </View>
          <Switch
            value={form.requires_proof}
            onValueChange={(v) => setForm({ ...form, requires_proof: v })}
            trackColor={{ true: colors.primary }}
          />
        </View>
        <View style={styles.line}>
          <Text style={styles.flex}>Activo</Text>
          <Switch
            value={form.is_active}
            onValueChange={(v) => setForm({ ...form, is_active: v })}
            trackColor={{ true: colors.primary }}
          />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  dim: { opacity: 0.3 },
  scroll: { padding: 16, gap: 16, paddingBottom: 48 },
  inner: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 },
  form: { gap: 12, padding: 14 },
  gap: { gap: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  method: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  qr: { width: 160, height: 160, borderWidth: 1, borderRadius: radius.md, alignSelf: 'center' },
  footer: { gap: 8 },
});
