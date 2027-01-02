import type { ReactNode } from 'react';
import { Linking, Text } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Bullet, Paragraph, Section, SettingsPage } from '@/components/ui/settings';
import { EmptyState } from '@/components/ui';
import { Colors, Fonts, themedStyles } from '@/constants/theme';

/**
 * Pages légales, mêmes textes que le site (frontend-web/app/legal/*). Ouvertes
 * depuis les Paramètres, la connexion et l'inscription, connecté ou non.
 */

const ISSUES_URL = 'https://github.com/Franckprivat/Saturn/issues';
const UPDATED = '31 décembre 2026';

type LegalSlug = 'conditions' | 'confidentialite' | 'cookies';

export const LEGAL_TITLES: Record<LegalSlug, string> = {
  conditions: 'Conditions d’utilisation',
  confidentialite: 'Politique de confidentialité',
  cookies: 'Politique de cookies',
};

function PageLink({ to, children }: { to: LegalSlug; children: ReactNode }) {
  return (
    <Text style={styles.link} onPress={() => router.push({ pathname: '/legal/[page]', params: { page: to } })}>
      {children}
    </Text>
  );
}

function IssuesLink() {
  return (
    <Text style={styles.link} onPress={() => Linking.openURL(ISSUES_URL)}>
      le dépôt GitHub de Saturn
    </Text>
  );
}

function B({ children }: { children: ReactNode }) {
  return <Text style={styles.bold}>{children}</Text>;
}

function Conditions() {
  return (
    <>
      <Section title="Ce qu’est Saturn">
        <Paragraph>
          Saturn est une messagerie conçue et développée par Franck dans le cadre d’un projet personnel. Elle permet
          d’échanger des messages privés, de discuter en groupe, de rejoindre des communautés et de passer des appels
          audio et vidéo. Le service est gratuit, sans publicité, et fourni tel quel : il peut évoluer, être
          interrompu ou s’arrêter à tout moment.
        </Paragraph>
      </Section>
      <Section title="Ton compte">
        <Bullet>Tu crées ton compte avec une adresse e-mail valide et un mot de passe que tu gardes pour toi.</Bullet>
        <Bullet>Tu es responsable de ce qui est fait depuis ton compte.</Bullet>
        <Bullet>Le compte démo est partagé : n’y écris rien de personnel, il est remis à zéro régulièrement.</Bullet>
      </Section>
      <Section title="Ce que tu publies">
        <Paragraph>
          Tes messages, photos, fichiers et messages vocaux restent à toi. Tu nous autorises seulement à les stocker
          et à les transmettre aux personnes à qui tu les envoies, le temps nécessaire au fonctionnement du service.
        </Paragraph>
        <Paragraph>Sur Saturn, il est interdit de :</Paragraph>
        <Bullet>harceler, menacer ou insulter d’autres personnes ;</Bullet>
        <Bullet>publier des contenus illégaux, haineux ou à caractère sexuel impliquant des mineurs ;</Bullet>
        <Bullet>envoyer du spam ou des liens malveillants ;</Bullet>
        <Bullet>chercher à contourner la sécurité du service ou à accéder aux comptes des autres.</Bullet>
        <Paragraph>
          Un compte qui ne respecte pas ces règles peut être suspendu ou supprimé. Les administrateurs d’une
          communauté peuvent aussi en exclure ou en bannir des membres.
        </Paragraph>
      </Section>
      <Section title="Responsabilité">
        <Paragraph>
          Saturn est un projet personnel, pas un service professionnel. Aucune disponibilité n’est garantie et des
          données peuvent être perdues : garde une copie de ce qui compte pour toi.
        </Paragraph>
      </Section>
      <Section title="Tes données">
        <Paragraph>
          Ce que nous collectons et pourquoi est expliqué dans la{' '}
          <PageLink to="confidentialite">politique de confidentialité</PageLink> et la{' '}
          <PageLink to="cookies">politique de cookies</PageLink>.
        </Paragraph>
      </Section>
      <Section title="Nous contacter">
        <Paragraph>
          Pour une question, un signalement ou une demande, ouvre un ticket sur <IssuesLink />.
        </Paragraph>
      </Section>
    </>
  );
}

function Confidentialite() {
  return (
    <>
      <Section title="Qui est responsable">
        <Paragraph>
          Saturn est un projet personnel édité par Franck. Il est le seul responsable des données que le service
          traite.
        </Paragraph>
      </Section>
      <Section title="Ce que nous collectons">
        <Bullet>
          <B>Ton compte</B> : nom, adresse e-mail, mot de passe (enregistré chiffré, jamais en clair) et, si tu les
          ajoutes, photo de profil, prénom, nom, pseudo, bio et liens vers tes réseaux.
        </Bullet>
        <Bullet>
          <B>Ce que tu envoies</B> : messages, réactions, photos, fichiers et messages vocaux, ainsi que les accusés
          de réception et de lecture.
        </Bullet>
        <Bullet>
          <B>Tes relations</B> : amis, groupes et communautés dont tu fais partie, invitations.
        </Bullet>
        <Bullet>
          <B>Tes appels</B> : un historique (qui, quand, durée). Le contenu audio et vidéo des appels n’est pas
          enregistré.
        </Bullet>
        <Bullet>
          <B>Tes connexions</B> : pour chaque session, l’adresse IP et l’appareil utilisé, pour sécuriser ton compte
          et te montrer tes appareils connectés.
        </Bullet>
        <Bullet>
          <B>Les notifications</B> : si tu les actives, l’adresse technique fournie par ton navigateur ou ton
          téléphone pour te les envoyer.
        </Bullet>
      </Section>
      <Section title="Pourquoi">
        <Paragraph>
          Uniquement pour faire fonctionner Saturn : te connecter, transmettre tes messages et tes appels, afficher
          ta présence et t’envoyer les e-mails liés à ton compte (vérification, mot de passe oublié). Aucune donnée
          n’est vendue, ni utilisée pour de la publicité ou du profilage.
        </Paragraph>
      </Section>
      <Section title="Qui y a accès">
        <Bullet>Les personnes avec qui tu discutes voient ce que tu leur envoies et ton profil.</Bullet>
        <Bullet>
          Les fichiers sont conservés dans un espace de stockage, et les e-mails passent par un serveur d’envoi.
        </Bullet>
        <Bullet>
          Les notifications passent par le service de ton navigateur ou de ton téléphone (par exemple Google,
          Mozilla ou Apple), qui ne voit pas le contenu de tes messages.
        </Bullet>
      </Section>
      <Section title="Combien de temps">
        <Paragraph>
          Tes données sont gardées tant que ton compte existe. Une session de connexion expire au bout de 7 jours
          sans activité. À la suppression de ton compte, ton profil, tes messages, tes sessions et tes autres données
          sont effacés de la base de données.
        </Paragraph>
      </Section>
      <Section title="Tes droits">
        <Paragraph>
          Tu peux à tout moment modifier ton profil depuis l’application. Tu peux aussi demander à consulter, à
          récupérer ou à supprimer tes données, ou la suppression de ton compte, en ouvrant un ticket sur{' '}
          <IssuesLink />. Si tu estimes que tes droits ne sont pas respectés, tu peux t’adresser à la CNIL.
        </Paragraph>
      </Section>
      <Section title="Cookies">
        <Paragraph>
          Les cookies et le stockage local utilisés sont détaillés dans la{' '}
          <PageLink to="cookies">politique de cookies</PageLink>.
        </Paragraph>
      </Section>
    </>
  );
}

function Cookies() {
  return (
    <>
      <Section title="En bref">
        <Paragraph>
          Saturn n’utilise aucun cookie publicitaire, aucun outil de mesure d’audience et aucun traceur tiers. Les
          seuls cookies servent à te garder connecté. Ils sont indispensables au service, c’est pourquoi aucun
          bandeau ne te demande ton accord.
        </Paragraph>
      </Section>
      <Section title="Cookies de connexion">
        <Bullet>
          <B>better-auth.session_token</B> : identifie ta session une fois connecté. Il expire au bout de 7 jours
          sans activité ou dès que tu te déconnectes.
        </Bullet>
        <Bullet>
          <B>better-auth.session_data</B> : garde une copie de ta session pendant 5 minutes pour éviter de la
          redemander au serveur à chaque page.
        </Bullet>
        <Paragraph>
          Dans l’appli mobile, ce cookie est gardé dans le stockage sécurisé de ton téléphone, et nulle part
          ailleurs.
        </Paragraph>
      </Section>
      <Section title="Stockage local">
        <Paragraph>
          Quelques réglages restent seulement sur ton appareil et ne sont jamais envoyés à un tiers : le thème
          choisi, les surnoms que tu donnes à tes contacts, les préférences de chaque conversation, les messages que
          tu as masqués pour toi et l’historique récent de tes appels.
        </Paragraph>
      </Section>
      <Section title="Les effacer">
        <Paragraph>
          Sur le site, tu peux supprimer les cookies et le stockage local depuis les réglages de ton navigateur. Dans
          l’appli, il suffit de te déconnecter ou de la désinstaller. Tes réglages locaux reviennent alors à leur
          valeur par défaut.
        </Paragraph>
        <Paragraph>
          Pour le reste de tes données, voir la{' '}
          <PageLink to="confidentialite">politique de confidentialité</PageLink>.
        </Paragraph>
      </Section>
    </>
  );
}

const PAGES: Record<LegalSlug, () => ReactNode> = {
  conditions: Conditions,
  confidentialite: Confidentialite,
  cookies: Cookies,
};

export default function LegalScreen() {
  const { page } = useLocalSearchParams<{ page: string }>();
  const slug = page as LegalSlug;
  const Content = PAGES[slug];
  if (!Content) {
    return <EmptyState icon="document-text-outline" title="Page introuvable" text="Cette page n’existe pas." />;
  }
  return (
    <SettingsPage>
      <Stack.Screen options={{ title: LEGAL_TITLES[slug] }} />
      <Text style={styles.updated}>Dernière mise à jour : {UPDATED}</Text>
      <Content />
    </SettingsPage>
  );
}

const styles = themedStyles(() => ({
  updated: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint },
  link: { color: Colors.primaryText, fontFamily: Fonts.semibold },
  bold: { fontFamily: Fonts.bold, color: Colors.text },
}));
