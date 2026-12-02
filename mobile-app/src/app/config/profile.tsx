import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Row, Section } from '@/components/ui/section';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { StateView } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { ApiError, uploadFile, type LocalFile } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { pickFile, type PickSource } from '@/lib/pick-file';
import { useMe } from '@/lib/queries';
import { useAvailability, useSaveProfile, useTeamsData } from '@/lib/settings-queries';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD = 8;

/** Web Ajustes › Perfil: name, photo, email, password, availability and sessions. */
export default function ProfileScreen() {
  const { colors } = useTheme();
  const { user, signOut } = useSession();
  const me = useMe();
  const save = useSaveProfile();
  const teams = useTeamsData();
  const availability = useAvailability();
  const profile = me.data?.profile;

  const [form, setForm] = useState<{ name: string; email: string } | null>(null);
  const [photo, setPhoto] = useState<LocalFile | null | 'remove'>(null);
  const [photoSheet, setPhotoSheet] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);

  if (me.isPending) return <StateView loading />;
  if (!profile) return <StateView icon="person-outline" title="No pudimos cargar tu perfil" />;

  const name = form?.name ?? profile.full_name ?? '';
  const email = form?.email ?? profile.email ?? '';
  const avatarUri = photo === 'remove' ? null : photo ? photo.uri : profile.avatar_url;
  const dirty =
    name.trim() !== (profile.full_name ?? '') ||
    email.trim().toLowerCase() !== (profile.email ?? '').toLowerCase() ||
    photo !== null;
  const mine = teams.data?.members.find((m) => m.user_id === user?.id);

  async function choose(source: PickSource) {
    setPhotoSheet(false);
    try {
      const f = await pickFile(source, { imagesOnly: true });
      if (f) setPhoto(f);
    } catch (err) {
      Alert.alert('No se pudo abrir', err instanceof Error ? err.message : 'Inténtalo de nuevo.');
    }
  }

  async function submit() {
    if (!name.trim()) return Alert.alert('Falta tu nombre', 'Escribe el nombre que verá tu equipo.');
    if (!EMAIL_RE.test(email.trim())) return Alert.alert('Correo no válido', 'Revisa el correo.');
    let avatar = profile?.avatar_url ?? null;
    try {
      if (photo === 'remove') avatar = null;
      else if (photo && user) {
        setUploading(true);
        const ext = photo.type.split('/')[1]?.split(';')[0] || 'jpg';
        avatar = (
          await uploadFile(photo, { bucket: 'avatars', path: `${user.id}/avatar-${Date.now()}.${ext}`, upsert: true })
        ).url;
      }
    } catch (err) {
      setUploading(false);
      return Alert.alert('No se pudo subir la foto', err instanceof ApiError ? err.message : 'Revisa tu conexión.');
    }
    setUploading(false);
    const changedEmail = email.trim().toLowerCase() !== (profile?.email ?? '').toLowerCase();
    save.mutate(
      { full_name: name.trim(), avatar_url: avatar, email: changedEmail ? email.trim() : undefined },
      {
        onSuccess: () => {
          setForm(null);
          setPhoto(null);
          Alert.alert('Perfil guardado');
        },
        onError: (err) =>
          Alert.alert(
            'No se pudo guardar',
            err instanceof ApiError && err.message === 'Email is already in use'
              ? 'Ese correo ya lo usa otra cuenta.'
              : err instanceof ApiError
                ? err.message
                : 'Revisa tu conexión.',
          ),
      },
    );
  }

  async function changePassword() {
    if (pw.next.length < MIN_PASSWORD)
      return Alert.alert('Contraseña muy corta', `Usa al menos ${MIN_PASSWORD} caracteres.`);
    if (pw.next !== pw.confirm)
      return Alert.alert('No coinciden', 'La nueva contraseña y su confirmación no coinciden.');
    setPwBusy(true);
    const { error } = await authClient.changePassword({
      currentPassword: pw.current,
      newPassword: pw.next,
      revokeOtherSessions: false,
    });
    setPwBusy(false);
    if (error)
      return Alert.alert(
        'No se pudo cambiar',
        error.status === 400 || error.status === 401 ? 'La contraseña actual no es correcta.' : (error.message ?? ''),
      );
    setPw({ current: '', next: '', confirm: '' });
    Alert.alert('Contraseña actualizada');
  }

  function signOutEverywhere() {
    Alert.alert(
      'Cerrar sesión en todos los dispositivos',
      'Se cerrará tu sesión en la web, en este teléfono y en cualquier otro equipo.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar todas',
          style: 'destructive',
          onPress: async () => {
            const { error } = await authClient.revokeSessions();
            if (error) return Alert.alert('No se pudo cerrar', error.message ?? '');
            await signOut();
          },
        },
      ],
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Pressable onPress={() => setPhotoSheet(true)} accessibilityRole="button" accessibilityLabel="Cambiar foto">
            <Avatar name={name || email} uri={avatarUri} size={88} />
          </Pressable>
          <Button title="Cambiar foto" variant="ghost" onPress={() => setPhotoSheet(true)} />
        </View>

        <Section title="Tus datos">
          <View style={styles.form}>
            <TextField label="Nombre" value={name} onChangeText={(v) => setForm({ name: v, email })} maxLength={200} />
            <TextField
              label="Correo (con el que inicias sesión)"
              value={email}
              onChangeText={(v) => setForm({ name, email: v })}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Button title="Guardar" onPress={submit} disabled={!dirty} loading={save.isPending || uploading} />
          </View>
        </Section>

        {mine ? (
          <Section title="Disponibilidad">
            <Row
              icon="radio-button-on-outline"
              label={mine.available ? 'Disponible' : 'No disponible'}
              value="Solo las personas disponibles reciben conversaciones automáticas."
              right={
                <Switch
                  value={mine.available}
                  onValueChange={(v) => availability.mutate(v)}
                  trackColor={{ true: colors.primary }}
                  accessibilityLabel="Disponible"
                />
              }
              last
            />
          </Section>
        ) : null}

        <Section title="Contraseña">
          <View style={styles.form}>
            <TextField
              label="Contraseña actual"
              value={pw.current}
              onChangeText={(v) => setPw({ ...pw, current: v })}
              secureTextEntry
              autoCapitalize="none"
            />
            <TextField
              label={`Nueva contraseña (mínimo ${MIN_PASSWORD})`}
              value={pw.next}
              onChangeText={(v) => setPw({ ...pw, next: v })}
              secureTextEntry
              autoCapitalize="none"
            />
            <TextField
              label="Confirma la nueva contraseña"
              value={pw.confirm}
              onChangeText={(v) => setPw({ ...pw, confirm: v })}
              secureTextEntry
              autoCapitalize="none"
            />
            <Button
              title="Cambiar contraseña"
              variant="secondary"
              onPress={changePassword}
              disabled={!pw.current || !pw.next}
              loading={pwBusy}
            />
          </View>
        </Section>

        <Section title="Sesiones">
          <Row
            icon="log-out-outline"
            label="Cerrar sesión en todos los dispositivos"
            onPress={signOutEverywhere}
            last
          />
        </Section>
      </ScrollView>

      <Sheet visible={photoSheet} onClose={() => setPhotoSheet(false)} title="Foto de perfil">
        <SheetOption label="Elegir de la galería" onPress={() => choose('library')} />
        <SheetOption label="Tomar una foto" onPress={() => choose('camera')} />
        {avatarUri ? (
          <SheetOption
            label="Quitar foto"
            danger
            onPress={() => {
              setPhotoSheet(false);
              setPhoto('remove');
            }}
          />
        ) : null}
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 20, paddingBottom: 48 },
  hero: { alignItems: 'center', gap: 4 },
  form: { gap: 12, padding: 14 },
});
