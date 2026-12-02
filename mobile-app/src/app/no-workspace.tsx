import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { StateView } from '@/components/ui/state-view';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

/** Signed in, but no business yet (or the server could not be reached). */
export default function NoWorkspaceScreen() {
  const { colors } = useTheme();
  const { status, refresh, signOut, user } = useSession();
  const offline = status === 'error';
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <View style={styles.logo}>
        <Logo width={150} />
      </View>
      <StateView
        icon={offline ? 'cloud-offline-outline' : 'storefront-outline'}
        title={offline ? 'Sin conexión con Whasalia' : 'Aún no tienes un negocio'}
        message={
          offline
            ? 'Revisa tu internet e inténtalo de nuevo.'
            : `Crea tu negocio en whasalia.com con ${user?.email ?? 'tu cuenta'} y vuelve aquí.`
        }
        action={{ title: 'Intentar de nuevo', onPress: refresh }}
      />
      <View style={styles.footer}>
        <Button title="Cerrar sesión" variant="ghost" onPress={signOut} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  logo: { alignItems: 'center', paddingTop: 24 },
  footer: { padding: 20 },
});
