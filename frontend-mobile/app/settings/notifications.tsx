import { Stack } from 'expo-router';
import { Bullet, Paragraph, Section, SettingsPage } from '@/components/ui/settings';

/**
 * L'appli mobile n'envoie pas encore de notifications push : le serveur ne gère
 * que le Web Push des navigateurs (backend/src/push), et Expo Go ne reçoit plus
 * de push depuis le SDK 53. Cette page dit donc ce qui existe réellement.
 */
export default function NotificationsScreen() {
  return (
    <SettingsPage>
      <Stack.Screen options={{ title: 'Notifications' }} />
      <Section title="Quand l'appli est ouverte">
        <Paragraph>Les nouveautés arrivent en direct, sans rien activer :</Paragraph>
        <Bullet>les nouveaux messages apparaissent tout de suite dans tes discussions ;</Bullet>
        <Bullet>une pastille sur l&apos;onglet Discussions compte les messages non lus ;</Bullet>
        <Bullet>une pastille sur l&apos;onglet Amis compte les demandes d&apos;amis reçues.</Bullet>
      </Section>
      <Section title="Quand l'appli est fermée">
        <Paragraph>
          L&apos;appli mobile ne t&apos;envoie pas encore de notification quand elle est fermée. C&apos;est pour ça
          qu&apos;elle ne te demande pas l&apos;autorisation d&apos;en afficher.
        </Paragraph>
        <Paragraph>
          En attendant, le site Saturn peut te prévenir sur ordinateur : active « Notifications sur cet appareil »
          dans ton profil, sur le site.
        </Paragraph>
      </Section>
    </SettingsPage>
  );
}
