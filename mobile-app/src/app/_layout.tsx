import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppHeader } from '@/components/app-header';
import { usePushNavigation } from '@/hooks/use-push-navigation';
import { useRealtime } from '@/hooks/use-realtime';
import { ApiError } from '@/lib/api';
import { restoreThemeMode } from '@/lib/theme-mode';
import { SessionProvider, useSession } from '@/providers/session';
import { useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();
void restoreThemeMode();

// Refetch when the app comes back to the foreground.
AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
          },
        },
      }),
  );
  if (!fontsLoaded) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <RootNavigator />
        </SessionProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { status, workspace } = useSession();
  const { colors, dark } = useTheme();
  useRealtime(status === 'ready' ? (workspace?.id ?? null) : null);
  usePushNavigation();

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync();
  }, [status]);

  if (status === 'loading') return null;

  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          header: ({ options, route, navigation, back }) => (
            <AppHeader options={options} routeName={route.name} onBack={back ? navigation.goBack : undefined} />
          ),
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Protected guard={status === 'ready'}>
          <Stack.Screen name="(main)" options={{ headerShown: false }} />
          <Stack.Screen name="conversation/[id]/index" options={{ title: '' }} />
          <Stack.Screen name="conversation/[id]/details" options={{ title: 'Contacto' }} />
          <Stack.Screen name="order/[id]" options={{ title: 'Pedido' }} />
          <Stack.Screen name="contact/[id]" options={{ title: 'Contacto' }} />
          <Stack.Screen name="agent/[id]" options={{ title: 'Agente' }} />
          <Stack.Screen name="support" options={{ title: 'Soporte' }} />
          <Stack.Screen name="pipeline/[id]" options={{ title: 'Administrar embudo' }} />
          <Stack.Screen name="config/profile" options={{ title: 'Perfil' }} />
          <Stack.Screen name="config/members" options={{ title: 'Miembros' }} />
          <Stack.Screen name="config/teams" options={{ title: 'Grupos de atención' }} />
          <Stack.Screen name="config/tags" options={{ title: 'Etiquetas' }} />
          <Stack.Screen name="config/custom-fields" options={{ title: 'Campos personalizados' }} />
          <Stack.Screen name="config/quick-replies" options={{ title: 'Respuestas rápidas' }} />
          <Stack.Screen name="config/templates" options={{ title: 'Plantillas de mensaje' }} />
          <Stack.Screen name="config/mcp" options={{ title: 'Conector MCP' }} />
          <Stack.Screen name="config/billing" options={{ title: 'Tokens' }} />
          <Stack.Screen name="config/invoicing" options={{ title: 'Facturación' }} />
          <Stack.Screen name="config/integrations" options={{ title: 'Integraciones' }} />
          <Stack.Screen name="config/integration/[module]" options={{ title: 'Integración' }} />
          <Stack.Screen name="config/backup" options={{ title: 'Respaldo' }} />
          <Stack.Screen name="config/template/[id]" options={{ title: 'Plantilla' }} />
          <Stack.Screen name="config/business" options={{ title: 'Configuración del negocio' }} />
          <Stack.Screen name="config/business-profile" options={{ title: 'Perfil del negocio' }} />
          <Stack.Screen name="config/business-industry" options={{ title: 'Industria y módulos' }} />
          <Stack.Screen name="config/business-hours" options={{ title: 'Horarios' }} />
          <Stack.Screen name="config/business-orders" options={{ title: 'Pedidos y pagos' }} />
          <Stack.Screen name="config/lead-routing" options={{ title: 'Reparto de leads' }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'ready' || status === 'choose-workspace'}>
          <Stack.Screen
            name="select-workspace"
            options={{ title: 'Elige tu negocio', headerShown: status === 'ready' }}
          />
        </Stack.Protected>
        <Stack.Protected guard={status === 'no-workspace' || status === 'error'}>
          <Stack.Screen name="no-workspace" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signed-out'}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
