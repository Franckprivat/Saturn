import { ScrollView, StyleSheet, Text } from 'react-native';
import { Stack } from 'expo-router';
import { SettingsCard, SettingsRow } from '@/components/settings';
import { Colors, Fonts } from '@/constants/theme';
import { SERVER_URL } from '@/lib/config';
import { confirmSignOut } from '@/lib/sign-out';

export default function SettingsScreen() {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Paramètres' }} />
      <SettingsCard>
        <SettingsRow href="/settings/edit-profile" icon="person-circle-outline" label="Modifier le profil" />
        <SettingsRow href="/settings/links" icon="link-outline" label="Mes liens" />
        <SettingsRow href="/settings/account" icon="person-outline" label="Compte" />
        <SettingsRow href="/settings/devices" icon="laptop-outline" label="Appareils connectés" last />
      </SettingsCard>
      <SettingsCard>
        <SettingsRow href="/settings/appearance" icon="color-palette-outline" label="Apparence" />
        <SettingsRow href="/settings/notifications" icon="notifications-outline" label="Notifications" />
        <SettingsRow href="/settings/privacy" icon="shield-checkmark-outline" label="Confidentialité" last />
      </SettingsCard>
      <SettingsCard>
        <SettingsRow href="/settings/faq" icon="help-circle-outline" label="Questions fréquentes" />
        <SettingsRow href="/legal/conditions" icon="document-text-outline" label="Conditions d’utilisation" />
        <SettingsRow href="/legal/confidentialite" icon="shield-half-outline" label="Politique de confidentialité" />
        <SettingsRow href="/legal/cookies" icon="document-outline" label="Politique de cookies" last />
      </SettingsCard>
      <SettingsCard>
        <SettingsRow onPress={confirmSignOut} icon="log-out-outline" label="Se déconnecter" danger last />
      </SettingsCard>
      <Text style={styles.server}>Serveur : {SERVER_URL}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 20 },
  server: { textAlign: 'center', fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint },
});
