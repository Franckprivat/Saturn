import { ScrollView, Text } from 'react-native';
import { Stack } from 'expo-router';
import { SettingsCard, SettingsRow } from '@/components/settings';
import { ACCENTS, Colors, Fonts, THEMES, themePrefs, themedStyles } from '@/constants/theme';
import { SERVER_URL } from '@/lib/config';
import { confirmSignOut } from '@/lib/sign-out';

/** Thème choisi, affiché à droite de la ligne « Apparence ». */
function themeLabel() {
  const t = themePrefs.theme === 'system' ? 'Automatique' : THEMES[themePrefs.theme].label;
  return `${t} · ${ACCENTS[themePrefs.accent].label}`;
}

export default function SettingsScreen() {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Paramètres' }} />
      <SettingsCard>
        <SettingsRow href="/settings/edit-profile" icon="person-circle-outline" label="Modifier le profil" />
        <SettingsRow href="/settings/devices" icon="laptop-outline" label="Appareils connectés" last />
      </SettingsCard>
      <SettingsCard>
        <SettingsRow href="/settings/notifications" icon="notifications-outline" label="Notifications" />
        <SettingsRow href="/settings/privacy" icon="shield-checkmark-outline" label="Confidentialité" />
        <SettingsRow href="/settings/appearance" icon="color-palette-outline" label="Apparence" value={themeLabel()} last />
      </SettingsCard>
      <SettingsCard>
        <SettingsRow href="/settings/faq" icon="help-circle-outline" label="Questions fréquentes" last />
      </SettingsCard>
      <SettingsCard>
        <SettingsRow onPress={confirmSignOut} icon="log-out-outline" label="Se déconnecter" danger last />
      </SettingsCard>
      <Text style={styles.server}>Serveur : {SERVER_URL}</Text>
    </ScrollView>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 20 },
  server: { textAlign: 'center', fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint },
}));
