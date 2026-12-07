import { useEffect } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandBackground } from '@/components/brand-background';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { StateView } from '@/components/ui/state-view';
import { Text } from '@/components/ui/text';
import { openWeb } from '@/lib/web';
import { useSession } from '@/providers/session';

/** Signed in, but no business yet (or the server could not be reached). */
export default function NoWorkspaceScreen() {
  const { status, refresh, signOut, user } = useSession();
  const offline = status === 'error';

  // Back from the browser (business created on the web): check again.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  async function createBusiness() {
    // The browser has its own session: sign in there, then /welcome creates the business.
    await openWeb('/login?next=%2Fwelcome');
    await refresh();
  }

  return (
    <BrandBackground>
      <SafeAreaView style={styles.flex}>
        <View style={styles.logo}>
          <Logo width={150} />
        </View>
        {offline ? (
          <StateView
            icon="cloud-offline-outline"
            title="Sin conexión con Whasalia"
            message="Revisa tu internet e inténtalo de nuevo."
            action={{ title: 'Intentar de nuevo', onPress: refresh }}
          />
        ) : (
          <View style={styles.flex}>
            <StateView
              icon="storefront-outline"
              title="Aún no tienes un negocio"
              message={`Créalo en whasalia.com con ${user?.email ?? 'tu cuenta'}. Toma un minuto y luego vuelves aquí.`}
            />
            <View style={styles.actions}>
              <Button title="Crear mi negocio" onPress={createBusiness} />
              <Button title="Ya lo creé, actualizar" variant="secondary" onPress={refresh} />
              <Text variant="caption" muted style={styles.center}>
                Se abrirá whasalia.com. Entra con la misma cuenta.
              </Text>
            </View>
          </View>
        )}
        <View style={styles.footer}>
          <Button title="Cerrar sesión" variant="ghost" onPress={signOut} />
        </View>
      </SafeAreaView>
    </BrandBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  logo: { alignItems: 'center', paddingTop: 24 },
  actions: { gap: 12, paddingHorizontal: 24, width: '100%', maxWidth: 480, alignSelf: 'center' },
  center: { textAlign: 'center' },
  footer: { padding: 20 },
});
