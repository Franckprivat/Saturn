import { Stack } from 'expo-router';
import { Text } from 'react-native';
import { Bullet, Paragraph, Section, SettingsPage } from '@/components/ui/settings';
import { Colors, Fonts } from '@/constants/theme';
import { SERVER_URL } from '@/lib/config';

/** Décrit ce que l'appli et le serveur font réellement (voir backend/prisma/schema.prisma). */
export default function PrivacyScreen() {
  return (
    <SettingsPage>
      <Stack.Screen options={{ title: 'Confidentialité' }} />
      <Paragraph>
        Saturn est un projet personnel. Tes données sont enregistrées sur le serveur auquel l&apos;appli est
        connectée, et sur aucun autre service :
      </Paragraph>
      <Text style={{ fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint }}>{SERVER_URL}</Text>

      <Section title="Ce que le serveur enregistre">
        <Bullet>ton compte : adresse e-mail, nom, pseudo, bio et photo de profil ;</Bullet>
        <Bullet>ton mot de passe, enregistré sous une forme brouillée qui ne permet pas de le relire ;</Bullet>
        <Bullet>tes messages, les photos et fichiers que tu envoies, tes réactions ;</Bullet>
        <Bullet>quand tes messages ont été reçus et lus, pour afficher les accusés de lecture ;</Bullet>
        <Bullet>tes amis, tes groupes, tes communautés et l&apos;historique de tes appels ;</Bullet>
        <Bullet>ta dernière connexion, pour afficher si tu es en ligne ;</Bullet>
        <Bullet>tes sessions de connexion, avec l&apos;adresse IP et le type d&apos;appareil utilisés.</Bullet>
      </Section>

      <Section title="Qui peut lire tes messages">
        <Paragraph>
          Les membres de la discussion, du groupe ou du salon où tu écris. Les messages ne sont pas chiffrés de
          bout en bout : la personne qui gère le serveur peut techniquement y accéder.
        </Paragraph>
      </Section>

      <Section title="Sur ton téléphone">
        <Bullet>ta session est gardée dans le stockage sécurisé du téléphone, pour rester connecté ;</Bullet>
        <Bullet>l&apos;appli n&apos;accède à tes photos que quand tu en choisis une à envoyer ;</Bullet>
        <Bullet>aucune publicité, aucun outil de mesure d&apos;audience, aucun partage avec d&apos;autres services.</Bullet>
      </Section>

      <Section title="Supprimer tes données">
        <Paragraph>
          Quand tu supprimes un message, son texte et son fichier joint sont retirés de la discussion. Tu peux
          modifier ton profil à tout moment. La suppression du compte n&apos;existe pas encore dans l&apos;appli :
          demande-la à la personne qui gère le serveur.
        </Paragraph>
      </Section>
    </SettingsPage>
  );
}
