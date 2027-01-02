import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/og/pages';
import Link from 'next/link';
import { LegalPage, ISSUES_URL } from '@/components/landing/LegalPage';

export const metadata: Metadata = pageMetadata('privacy');

export default function ConfidentialitePage() {
  return (
    <LegalPage title="Politique de confidentialité" updated="31 décembre 2026">
      <section>
        <h2>Qui est responsable</h2>
        <p>
          Saturn est un projet personnel édité par Franck. Il est le seul responsable des données que le service
          traite.
        </p>
      </section>
      <section>
        <h2>Ce que nous collectons</h2>
        <ul>
          <li>
            <strong>Ton compte</strong> : nom, adresse e-mail, mot de passe (enregistré chiffré, jamais en clair)
            et, si tu les ajoutes, photo de profil, prénom, nom, pseudo, bio et liens vers tes réseaux.
          </li>
          <li>
            <strong>Ce que tu envoies</strong> : messages, réactions, photos, fichiers et messages vocaux, ainsi
            que les accusés de réception et de lecture.
          </li>
          <li>
            <strong>Tes relations</strong> : amis, groupes et communautés dont tu fais partie, invitations.
          </li>
          <li>
            <strong>Tes appels</strong> : un historique (qui, quand, durée). Le contenu audio et vidéo des appels
            n’est pas enregistré.
          </li>
          <li>
            <strong>Tes connexions</strong> : pour chaque session, l’adresse IP et le navigateur utilisé, pour
            sécuriser ton compte et te montrer tes appareils connectés.
          </li>
          <li>
            <strong>Les notifications</strong> : si tu les actives, l’adresse technique fournie par ton navigateur
            pour te les envoyer.
          </li>
        </ul>
      </section>
      <section>
        <h2>Pourquoi</h2>
        <p>
          Uniquement pour faire fonctionner Saturn : te connecter, transmettre tes messages et tes appels, afficher
          ta présence et t’envoyer les e-mails liés à ton compte (vérification, mot de passe oublié). Aucune
          donnée n’est vendue, ni utilisée pour de la publicité ou du profilage.
        </p>
      </section>
      <section>
        <h2>Qui y a accès</h2>
        <ul>
          <li>Les personnes avec qui tu discutes voient ce que tu leur envoies et ton profil.</li>
          <li>
            Les fichiers sont conservés dans un espace de stockage, et les e-mails passent par un serveur
            d’envoi.
          </li>
          <li>
            Les notifications passent par le service de ton navigateur (par exemple Google, Mozilla ou Apple),
            qui ne voit pas le contenu de tes messages.
          </li>
        </ul>
      </section>
      <section>
        <h2>Combien de temps</h2>
        <p>
          Tes données sont gardées tant que ton compte existe. Une session de connexion expire au bout de 7 jours
          sans activité. À la suppression de ton compte, ton profil, tes messages, tes sessions et tes autres
          données sont effacés de la base de données.
        </p>
      </section>
      <section>
        <h2>Tes droits</h2>
        <p>
          Tu peux à tout moment modifier ton profil depuis l’application. Tu peux aussi demander à consulter, à
          récupérer ou à supprimer tes données, ou la suppression de ton compte, en ouvrant un ticket sur{' '}
          <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
            le dépôt GitHub de Saturn
          </a>
          . Si tu estimes que tes droits ne sont pas respectés, tu peux t’adresser à la CNIL.
        </p>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>
          Les cookies et le stockage local utilisés sont détaillés dans la{' '}
          <Link href="/legal/cookies">politique de cookies</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
