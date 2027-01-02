import { Fragment, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Appearance } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SystemUI from 'expo-system-ui';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { CallManager } from '@/components/call/call-manager';
import { LaunchScreen } from '@/components/ui/launch-screen';
import { Colors, Fonts, getThemeVersion, refreshColors, subscribeTheme, themePrefs } from '@/constants/theme';
import { api, setUnauthorizedHandler } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import type { Profile } from '@/lib/types';
import { useRealtime } from '@/hooks/use-realtime';
import { useConvPrefsStore } from '@/store/conv-prefs';
import { useHiddenMessagesStore } from '@/store/hidden-messages';
import { useDraftStore } from '@/store/drafts';
import { useSessionStore } from '@/store/session';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Fichiers des polices : seulement les graisses utilisées, pas toute la famille. */
const FONT_FILES = {
  Montserrat_600SemiBold: require('@expo-google-fonts/montserrat/600SemiBold/Montserrat_600SemiBold.ttf'),
  Montserrat_700Bold: require('@expo-google-fonts/montserrat/700Bold/Montserrat_700Bold.ttf'),
  SourceSans3_400Regular: require('@expo-google-fonts/source-sans-3/400Regular/SourceSans3_400Regular.ttf'),
  SourceSans3_400Regular_Italic: require('@expo-google-fonts/source-sans-3/400Regular_Italic/SourceSans3_400Regular_Italic.ttf'),
  SourceSans3_500Medium: require('@expo-google-fonts/source-sans-3/500Medium/SourceSans3_500Medium.ttf'),
  SourceSans3_600SemiBold: require('@expo-google-fonts/source-sans-3/600SemiBold/SourceSans3_600SemiBold.ttf'),
  SourceSans3_700Bold: require('@expo-google-fonts/source-sans-3/700Bold/SourceSans3_700Bold.ttf'),
};

/** Durée minimale de l'écran de lancement, pour qu'il ne clignote pas. */
const LAUNCH_MIN_MS = 1000;

/**
 * Thème de navigation (en-têtes, fond des écrans) aux couleurs du thème en
 * cours. `version` n'est pas lu : il dit au React Compiler de recalculer
 * quand le thème change (il garde sinon en mémoire ce qui ne lit que Colors).
 */
function navTheme(version: number) {
  const base = Colors.isDark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    dark: Colors.isDark,
    colors: {
      ...base.colors,
      primary: Colors.primary,
      background: Colors.bg,
      card: Colors.surface,
      text: Colors.text,
      border: Colors.border,
      notification: Colors.primary,
    },
  };
}

/**
 * Suit le thème choisi dans Apparence : renvoie un numéro qui change à chaque
 * changement de thème. En « Automatique », suit aussi le réglage du téléphone.
 */
function useThemeVersion() {
  const version = useSyncExternalStore(subscribeTheme, getThemeVersion, getThemeVersion);
  useEffect(() => {
    const sub = Appearance.addChangeListener(() => {
      if (themePrefs.theme === 'system') refreshColors();
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    // Fond natif derrière l'appli (visible pendant les transitions)
    SystemUI.setBackgroundColorAsync(Colors.bg).catch(() => {});
  }, [version]);
  return version;
}

/** Effets liés à la session : temps réel et profil complet. */
function SessionEffects({ userId }: { userId: string }) {
  useRealtime(userId);
  useEffect(() => {
    void useConvPrefsStore.getState().load(userId);
    void useHiddenMessagesStore.getState().load(userId);
    void useDraftStore.getState().load(userId);
  }, [userId]);
  useEffect(() => {
    api<Profile>('/users/me')
      .then((p) => useSessionStore.getState().setProfile(p))
      .catch(() => {});
  }, [userId]);
  return <CallManager userId={userId} />;
}

/**
 * Redessine un écran quand le thème change. L'écran est d'abord retiré un
 * instant puis remis : retiré et remis d'un coup, il perdrait le titre qu'il
 * donne lui-même à son en-tête (effacé par la navigation après coup).
 */
function ScreenRemount({ version, children }: { version: number; children: ReactNode }) {
  const [shown, setShown] = useState(version);
  useEffect(() => {
    if (shown === version) return;
    // Au rendu suivant, une fois l'ancien écran retiré
    const id = requestAnimationFrame(() => setShown(version));
    return () => cancelAnimationFrame(id);
  }, [shown, version]);
  return shown === version ? <Fragment key={version}>{children}</Fragment> : null;
}

/**
 * Navigation de l'appli, aux couleurs du thème en cours. Quand le thème
 * change, chaque écran est redessiné (clé dans screenLayout) sans perdre la
 * pile de navigation : on reste sur l'écran Apparence, et « Retour » marche.
 */
function ThemedNavigator({ signedIn, version }: { signedIn: boolean; version: number }) {
  const theme = navTheme(version);
  return (
    <ThemeProvider value={theme}>
      <Stack
        screenLayout={({ children }) => <ScreenRemount version={version}>{children}</ScreenRemount>}
        screenOptions={{
          headerTintColor: theme.colors.primary,
          headerTitleStyle: { color: theme.colors.text, fontFamily: Fonts.heading },
          headerStyle: { backgroundColor: theme.colors.card },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        {/* Déconnecté : retour à la connexion (sans redirectTo, expo-router prend le nom d'écran le plus court) */}
        <Stack.Protected guard={signedIn} redirectTo="/login">
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="chat/[id]" options={{ title: '' }} />
          <Stack.Screen name="community/[id]" options={{ title: '' }} />
          <Stack.Screen name="communities/join/[token]" options={{ title: 'Invitation' }} />
          <Stack.Screen name="contact/[id]" options={{ title: 'Infos du contact' }} />
          <Stack.Screen name="contact/edit" options={{ title: 'Modifier', presentation: 'modal' }} />
          <Stack.Screen name="chat-theme" options={{ title: 'Thème de la discussion', presentation: 'modal' }} />
          <Stack.Screen name="contact/messages" options={{ title: '' }} />
          <Stack.Screen name="contact/media" options={{ title: '' }} />
          <Stack.Screen name="group/[id]" options={{ title: 'Infos du groupe' }} />
          <Stack.Screen name="group/edit" options={{ title: 'Modifier le groupe', presentation: 'modal' }} />
          <Stack.Screen name="group/add-members" options={{ title: 'Ajouter des membres', presentation: 'modal' }} />
          <Stack.Screen name="new-group" options={{ title: 'Nouveau groupe', presentation: 'modal' }} />
          <Stack.Screen name="new-chat" options={{ title: 'Nouvelle discussion', presentation: 'modal' }} />
          <Stack.Screen name="activity" options={{ title: 'Activité' }} />
          {/*
            Écrans du compte : non protégés, ils restaient ouverts une fois
            déconnecté, et « Se déconnecter » tombait sur « Scanner un QR code ».
          */}
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/account" />
          <Stack.Screen name="settings/appearance" />
          <Stack.Screen name="settings/devices" />
          <Stack.Screen name="settings/edit-profile" />
          <Stack.Screen name="settings/faq" />
          <Stack.Screen name="settings/links" />
          <Stack.Screen name="settings/notifications" />
          <Stack.Screen name="settings/password" />
          <Stack.Screen name="settings/privacy" />
          <Stack.Screen name="scan" />
          <Stack.Screen name="share-profile" />
          <Stack.Screen name="send-profile" />
          <Stack.Screen name="forward" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="signup" options={{ title: 'Créer un compte' }} />
          <Stack.Screen name="forgot-password" options={{ title: 'Mot de passe oublié' }} />
        </Stack.Protected>
        {/* Accessibles connecté ou non : lien de l'e-mail, pages légales */}
        <Stack.Screen name="reset-password" options={{ title: 'Nouveau mot de passe' }} />
        <Stack.Screen name="legal/[page]" options={{ title: '' }} />
      </Stack>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const { data: session, isPending } = authClient.useSession();
  const themeVersion = useThemeVersion();
  const userId = session?.user?.id;
  // Polices du site ; en cas d'échec, l'appli s'ouvre quand même (police du système)
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);

  // L'écran de lancement reste au moins LAUNCH_MIN_MS, et tant que la session charge
  const [minElapsed, setMinElapsed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMinElapsed(true), LAUNCH_MIN_MS);
    return () => clearTimeout(t);
  }, []);

  // 401 du backend : on relit la session ; si elle a expiré, retour au login
  useEffect(() => {
    let last = 0;
    setUnauthorizedHandler(() => {
      if (Date.now() - last < 5000) return;
      last = Date.now();
      authClient.$store.notify('$sessionSignal');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  if (isPending || !minElapsed || (!fontsLoaded && !fontError)) {
    // L'écran natif s'efface une fois sa copie affichée : aucun changement visible
    return <LaunchScreen onReady={() => SplashScreen.hideAsync().catch(() => {})} />;
  }
  return (
    <>
      <ThemedNavigator signedIn={!!userId} version={themeVersion} />
      {/* Hors de la navigation : changer de thème ne coupe ni le temps réel ni un appel en cours */}
      {userId && <SessionEffects userId={userId} />}
    </>
  );
}
