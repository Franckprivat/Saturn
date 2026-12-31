import { Stack } from 'expo-router';
import { Paragraph, Section, SettingsPage } from '@/components/settings';

export default function FaqScreen() {
  return (
    <SettingsPage>
      <Stack.Screen options={{ title: 'Questions fréquentes' }} />
      <Section title="Comment ajouter un ami ?">
        <Paragraph>
          Onglet Amis, puis Ajouter : tape son pseudo ou son adresse e-mail exacte. La personne reçoit une demande
          à accepter dans son onglet Amis.
        </Paragraph>
      </Section>
      <Section title="Comment modifier ou supprimer un message ?">
        <Paragraph>
          Appuie longuement sur un de tes messages : tu peux y répondre, le copier, le modifier ou le supprimer.
        </Paragraph>
      </Section>
      <Section title="Comment rejoindre une communauté ?">
        <Paragraph>
          Onglet Communautés, puis Rejoindre : colle le lien d&apos;invitation qu&apos;on t&apos;a envoyé.
        </Paragraph>
      </Section>
      <Section title="Pourquoi je ne reçois pas de notification ?">
        <Paragraph>
          L&apos;appli mobile ne t&apos;envoie pas encore de notification quand elle est fermée. Les détails sont dans
          Profil, puis Notifications.
        </Paragraph>
      </Section>
      <Section title="Puis-je passer des appels depuis l'appli ?">
        <Paragraph>
          Pas encore : les appels audio et vidéo se passent sur le site Saturn. Les salons vocaux des communautés
          arrivent bientôt.
        </Paragraph>
      </Section>
      <Section title="Comment changer ma photo ou mon pseudo ?">
        <Paragraph>
          Onglet Profil : touche ta photo pour la changer, modifie ton pseudo ou ta bio, puis Enregistrer.
        </Paragraph>
      </Section>
    </SettingsPage>
  );
}
