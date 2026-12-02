import { useQuery } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { StateView } from '@/components/ui/state-view';
import { authCookieHeader } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { useTheme } from '@/theme';

/**
 * A page of the web app inside the app, signed in with the app's own session:
 * the cookie goes in the first request and is written to document.cookie before
 * the page runs, so the page's own API calls carry it too. The web's sidebar,
 * header and banners are hidden (the app has its own menu), and anything that
 * leads to plans or payments is hidden and blocked (subscriptions are web-only).
 */

const BLOCKED = /\/(pricing|precios|plans|checkout)\b|tab=(invoicing|billing)\b|subscribe=1|culqi/i;

const CSS = `
div:has(> main) > :not(main) { display: none !important; }
div:has(> div > main) > :not(:has(> main)) { display: none !important; }
main { padding-top: 12px !important; }
a[href*="tab=invoicing"], a[href*="tab=billing"], a[href*="/pricing"], a[href*="/precios"],
a[href*="subscribe=1"], [data-upgrade], [data-pricing] { display: none !important; }
`;

function injected(cookie: string): string {
  const writes = cookie
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `document.cookie=${JSON.stringify(`${p}; path=/; secure; samesite=lax`)};`)
    .join('');
  return `(function(){try{${writes}}catch(e){}
var s=document.createElement('style');s.textContent=${JSON.stringify(CSS)};
(document.head||document.documentElement).appendChild(s);
document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a');
if(a&&${BLOCKED}.test(a.getAttribute('href')||'')){e.preventDefault();e.stopPropagation();}},true);
})();true;`;
}

export function WebPage({ path }: { path: string }) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const cookie = useQuery({ queryKey: ['web-cookie'], queryFn: authCookieHeader, staleTime: 60_000 });
  const origin = API_URL.replace(/\/$/, '');

  if (cookie.isPending) return <StateView loading />;
  const jar = cookie.data ?? '';
  if (failed || cookie.isError)
    return (
      <StateView
        icon="cloud-offline-outline"
        title="No se pudo abrir esta sección"
        message="Revisa tu conexión e inténtalo de nuevo."
        action={{
          title: 'Reintentar',
          onPress: () => {
            setFailed(false);
            void cookie.refetch();
          },
        }}
      />
    );

  function allow(req: WebViewNavigation): boolean {
    if (BLOCKED.test(req.url)) return false;
    if (
      req.url.startsWith(origin) ||
      req.url.startsWith('about:') ||
      req.url.startsWith('blob:') ||
      req.url.startsWith('data:')
    )
      return true;
    // Other sites (docs, Calendly, maps…) open in the browser, outside the app session.
    if (/^https?:/.test(req.url)) void WebBrowser.openBrowserAsync(req.url);
    return false;
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <WebView
        source={{ uri: `${origin}${path}`, headers: { Cookie: jar } }}
        injectedJavaScriptBeforeContentLoaded={injected(jar)}
        injectedJavaScript={injected(jar)}
        onShouldStartLoadWithRequest={allow}
        onError={() => setFailed(true)}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled={false}
        startInLoadingState
        renderLoading={() => (
          <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: colors.background }]}>
            <ActivityIndicator color={colors.primary} />
          </View>
        )}
        pullToRefreshEnabled
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows={false}
        style={{ backgroundColor: colors.background }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
