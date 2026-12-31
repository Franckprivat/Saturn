import { View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Colors, themedStyles } from '@/constants/theme';

/**
 * Écran de lancement côté appli : copie conforme de l'écran natif
 * (fond papier, chat argile de 100 pt). Expo Go n'affiche pas l'écran natif,
 * c'est donc celui-ci qu'on y voit ; dans l'appli installée, il prend le relais
 * de l'écran natif sans changement visible.
 */
export function LaunchScreen({ onReady }: { onReady?: () => void }) {
  return (
    <View style={styles.root} onLayout={onReady}>
      <StatusBar style={Colors.isDark ? 'light' : 'dark'} />
      <Image source={require('@/assets/images/splash-icon.png')} style={styles.logo} contentFit="contain" />
    </View>
  );
}

const styles = themedStyles(() => ({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },
  logo: { width: 100, height: 100 },
}));
