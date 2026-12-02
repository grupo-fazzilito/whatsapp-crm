import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandBackground } from '@/components/brand-background';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TextField, type TextInputRef } from '@/components/ui/text-field';
import { authClient } from '@/lib/auth-client';
import { openWeb } from '@/lib/web';
import { radius, useTheme } from '@/theme';

/** Server error codes → short Spanish messages. */
function errorMessage(err: { code?: string; message?: string; status?: number } | null): string {
  if (!err) return 'No pudimos iniciar sesión. Inténtalo de nuevo.';
  if (err.code === 'INVALID_EMAIL_OR_PASSWORD') return 'Correo o contraseña incorrectos.';
  if (err.code === 'ADMIN_USE_PANEL') return 'Esta cuenta solo puede entrar desde el panel de administración.';
  if (err.status === 429) return 'Demasiados intentos. Espera un momento.';
  if (err.status === 0 || !err.status) return 'No hay conexión con Whasalia. Revisa tu internet.';
  return err.message || 'No pudimos iniciar sesión. Inténtalo de nuevo.';
}

export default function SignInScreen() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fbLoading, setFbLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<TextInputRef>(null);

  const canSubmit = /\S+@\S+\.\S+/.test(email.trim()) && password.length >= 6;

  async function submit() {
    if (!canSubmit || loading) return;
    setLoading(true);
    setError(null);
    try {
      const { error: err } = await authClient.signIn.email({ email: email.trim().toLowerCase(), password });
      if (err) setError(errorMessage(err));
      // On success the session changes and the navigator moves on.
    } catch {
      setError(errorMessage(null));
    } finally {
      setLoading(false);
    }
  }

  /** Facebook in the in-app browser; the session comes back through whasalia:// (exp:// in Expo Go). */
  async function signInWithFacebook() {
    if (fbLoading || loading) return;
    setFbLoading(true);
    setError(null);
    try {
      const res = await authClient.signIn.social({ provider: 'facebook', callbackURL: '/' });
      if (res?.error) setError(errorMessage(res.error));
      // Cancelled: nothing to show. Success: the session changes and the navigator moves on.
    } catch {
      setError('No pudimos entrar con Facebook. Inténtalo de nuevo.');
    } finally {
      setFbLoading(false);
    }
  }

  return (
    <BrandBackground>
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <Logo width={190} />
              <Text variant="title" style={styles.center}>
                Bienvenido de nuevo
              </Text>
              <Text muted style={styles.center}>
                Entra para responder a tus clientes desde el celular.
              </Text>
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <TextField
                label="Correo"
                value={email}
                onChangeText={setEmail}
                placeholder="tu@negocio.com"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
              <TextField
                ref={passwordRef}
                label="Contraseña"
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                secureTextEntry={!showPassword}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                right={
                  <Pressable
                    onPress={() => setShowPassword((v) => !v)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={colors.textMuted}
                    />
                  </Pressable>
                }
              />

              {error ? (
                <View style={[styles.error, { backgroundColor: colors.dangerSoft }]} accessibilityLiveRegion="polite">
                  <Ionicons name="alert-circle" size={18} color={colors.danger} />
                  <Text variant="label" color={colors.danger} style={styles.flex}>
                    {error}
                  </Text>
                </View>
              ) : null}

              <Button title="Iniciar sesión" onPress={submit} loading={loading} disabled={!canSubmit || fbLoading} />

              <View style={styles.divider} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <View style={[styles.line, { backgroundColor: colors.border }]} />
                <Text variant="caption" muted>
                  o
                </Text>
                <View style={[styles.line, { backgroundColor: colors.border }]} />
              </View>

              <Button
                title="Continuar con Facebook"
                variant="facebook"
                icon={<Ionicons name="logo-facebook" size={20} color="#ffffff" />}
                onPress={signInWithFacebook}
                loading={fbLoading}
                disabled={loading}
              />
            </View>

            <View style={styles.signup}>
              <Text muted>¿Aún no tienes cuenta?</Text>
              <Pressable onPress={() => openWeb('/signup')} hitSlop={8} accessibilityRole="link">
                <Text variant="label" color={colors.primary}>
                  Crear cuenta
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </BrandBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 24,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  header: { alignItems: 'center', gap: 10 },
  center: { textAlign: 'center' },
  card: { gap: 16, padding: 20, borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
  signup: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.md },
});
