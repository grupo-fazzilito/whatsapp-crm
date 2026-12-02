import { useQuery } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { SectionTabs } from '@/components/section-tabs';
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
 *
 * The WebView first loads a tiny page on the web's own origin that writes the
 * session cookies into the WebView's cookie store and the app's light/dark mode
 * into the web's localStorage, then opens the section. Without this, Android can
 * run the injected script too late: /api/me answers 401 and the web renders
 * nothing (a black screen), and the web always defaults to dark mode.
 */

const BLOCKED = /\/(pricing|precios|plans|checkout)\b|tab=(invoicing|billing)\b|subscribe=1|culqi/i;

const CSS = `
div:has(> main) > :not(main) { display: none !important; }
div:has(> div > main) > :not(:has(> main)) { display: none !important; }
main { padding-top: 12px !important; padding-bottom: 96px !important; }
main aside:has(+ .min-w-0) { display: none !important; }
.wa-fab { position: fixed !important; right: 16px !important; bottom: calc(24px + env(safe-area-inset-bottom)) !important;
  width: 56px !important; height: 56px !important; min-width: 0 !important; padding: 0 !important; margin: 0 !important;
  border-radius: 28px !important; font-size: 0 !important; gap: 0 !important; z-index: 40 !important;
  display: flex !important; align-items: center !important; justify-content: center !important;
  background: #10b981 !important; color: #fff !important; border: 0 !important;
  box-shadow: 0 6px 16px rgba(0,0,0,.25) !important; }
.wa-fab > :not(svg) { display: none !important; }
.wa-fab svg { width: 26px !important; height: 26px !important; margin: 0 !important; }
a[href*="tab=invoicing"], a[href*="tab=billing"], a[href*="/pricing"], a[href*="/precios"],
a[href*="subscribe=1"], [data-upgrade], [data-pricing] { display: none !important; }
`;

function cookieWrites(cookie: string): string {
  return cookie
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `document.cookie=${JSON.stringify(`${p}; path=/; secure; samesite=lax`)};`)
    .join('');
}

const MODE_KEY = 'whasalia.mtheme';

function boot(cookie: string, url: string, dark: boolean): string {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head>
<body style="background:${dark ? '#0f172a' : '#ffffff'}"><script>
try{${cookieWrites(cookie)}}catch(e){}
try{localStorage.setItem(${JSON.stringify(MODE_KEY)},${JSON.stringify(dark ? 'dark' : 'light')});}catch(e){}
location.replace(${JSON.stringify(url)});
</script></body></html>`;
}

/**
 * The page's main "add" button (the first one with a + icon, outside dialogs)
 * becomes the app's round + button at the bottom right, as on the native screens.
 */
const FAB_JS = `function waFab(){if(document.querySelector('.wa-fab'))return;
var b=[].slice.call(document.querySelectorAll('main button, main a')).find(function(el){
return el.querySelector(':scope > svg.lucide-plus')&&!el.closest('[role=dialog]')&&el.offsetParent!==null;});
if(b){b.classList.add('wa-fab');if(!b.getAttribute('aria-label'))b.setAttribute('aria-label',(b.textContent||'Agregar').trim());}}
new MutationObserver(waFab).observe(document.documentElement,{childList:true,subtree:true});`;

function injected(cookie: string): string {
  return `(function(){if(window.__wa)return;window.__wa=1;try{${cookieWrites(cookie)}}catch(e){}
${FAB_JS}
var s=document.createElement('style');s.textContent=${JSON.stringify(CSS)};
(document.head||document.documentElement).appendChild(s);
document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a');
if(a&&${BLOCKED}.test(a.getAttribute('href')||'')){e.preventDefault();e.stopPropagation();}},true);
})();true;`;
}

/** `section`: the app screen name, to show its section's tabs on top (Agentes · Preguntas frecuentes…). */
export function WebPage({ path, section }: { path: string; section?: string }) {
  const { colors, dark } = useTheme();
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
      {section ? <SectionTabs screen={section} /> : null}
      <WebView
        source={{ html: boot(jar, `${origin}${path}`, dark), baseUrl: `${origin}/` }}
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
