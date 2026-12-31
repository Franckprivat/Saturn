import { useEffect, useState } from 'react';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { CallManager } from '@/components/call/call-manager';
import { LaunchScreen } from '@/components/launch-screen';
import { Colors, Fonts } from '@/constants/theme';
import { api, setUnauthorizedHandler } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import type { Profile } from '@/lib/types';
import { useRealtime } from '@/hooks/use-realtime';
import { useConvPrefsStore } from '@/store/conv-prefs';
import { useHiddenMessagesStore } from '@/store/hidden-messages';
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

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.primary,
    background: Colors.bg,
    card: Colors.surface,
    text: Colors.text,
    border: Colors.border,
    notification: Colors.primary,
  },
};

/** Effets liés à la session : temps réel et profil complet. */
function SessionEffects({ userId }: { userId: string }) {
  useRealtime(userId);
  useEffect(() => {
    void useConvPrefsStore.getState().load(userId);
    void useHiddenMessagesStore.getState().load(userId);
  }, [userId]);
  useEffect(() => {
    api<Profile>('/users/me')
      .then((p) => useSessionStore.getState().setProfile(p))
      .catch(() => {});
  }, [userId]);
  return <CallManager userId={userId} />;
}

export default function RootLayout() {
  const { data: session, isPending } = authClient.useSession();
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
  const signedIn = !!userId;

  return (
    <ThemeProvider value={navTheme}>
      <Stack
        screenOptions={{
          headerTintColor: Colors.primary,
          headerTitleStyle: { color: Colors.text, fontFamily: Fonts.heading },
          headerStyle: { backgroundColor: Colors.surface },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: Colors.bg },
        }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="chat/[id]" options={{ title: '' }} />
          <Stack.Screen name="community/[id]" options={{ title: '' }} />
          <Stack.Screen name="communities/join/[token]" options={{ title: 'Invitation' }} />
          <Stack.Screen name="contact/[id]" options={{ title: 'Infos du contact' }} />
          <Stack.Screen name="contact/edit" options={{ title: 'Modifier', presentation: 'modal' }} />
          <Stack.Screen name="contact/messages" options={{ title: '' }} />
          <Stack.Screen name="contact/media" options={{ title: '' }} />
          <Stack.Screen name="group/[id]" options={{ title: 'Infos du groupe' }} />
          <Stack.Screen name="group/edit" options={{ title: 'Modifier le groupe', presentation: 'modal' }} />
          <Stack.Screen name="group/add-members" options={{ title: 'Ajouter des membres', presentation: 'modal' }} />
          <Stack.Screen name="new-group" options={{ title: 'Nouveau groupe', presentation: 'modal' }} />
          <Stack.Screen name="activity" options={{ title: 'Activité' }} />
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
      {userId && <SessionEffects userId={userId} />}
      <StatusBar style="dark" />
    </ThemeProvider>
  );
}
