import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/og/pages';
import Link from 'next/link';
import { LegalPage, ISSUES_URL } from '@/components/landing/LegalPage';

export const metadata: Metadata = pageMetadata('terms');

export default function ConditionsPage() {
  return (
    <LegalPage title="Conditions d’utilisation" updated="31 décembre 2026">
      <section>
        <h2>Ce qu’est Saturn</h2>
        <p>
          Saturn est une messagerie conçue et développée par Franck dans le cadre d’un projet personnel. Elle
          permet d’échanger des messages privés, de discuter en groupe, de rejoindre des communautés et de passer
          des appels audio et vidéo. Le service est gratuit, sans publicité, et fourni tel quel : il peut évoluer,
          être interrompu ou s’arrêter à tout moment.
        </p>
      </section>
      <section>
        <h2>Ton compte</h2>
        <ul>
          <li>Tu crées ton compte avec une adresse e-mail valide et un mot de passe que tu gardes pour toi.</li>
          <li>Tu es responsable de ce qui est fait depuis ton compte.</li>
          <li>
            Le compte démo est partagé : n’y écris rien de personnel, il est remis à zéro régulièrement.
          </li>
        </ul>
      </section>
      <section>
        <h2>Ce que tu publies</h2>
        <p>
          Tes messages, photos, fichiers et messages vocaux restent à toi. Tu nous autorises seulement à les
          stocker et à les transmettre aux personnes à qui tu les envoies, le temps nécessaire au fonctionnement
          du service.
        </p>
        <p>Sur Saturn, il est interdit de :</p>
        <ul>
          <li>harceler, menacer ou insulter d’autres personnes ;</li>
          <li>publier des contenus illégaux, haineux ou à caractère sexuel impliquant des mineurs ;</li>
          <li>envoyer du spam ou des liens malveillants ;</li>
          <li>chercher à contourner la sécurité du service ou à accéder aux comptes des autres.</li>
        </ul>
        <p>
          Un compte qui ne respecte pas ces règles peut être suspendu ou supprimé. Les administrateurs d’une
          communauté peuvent aussi en exclure ou en bannir des membres.
        </p>
      </section>
      <section>
        <h2>Responsabilité</h2>
        <p>
          Saturn est un projet personnel, pas un service professionnel. Aucune disponibilité n’est garantie et des
          données peuvent être perdues : garde une copie de ce qui compte pour toi.
        </p>
      </section>
      <section>
        <h2>Tes données</h2>
        <p>
          Ce que nous collectons et pourquoi est expliqué dans la{' '}
          <Link href="/legal/confidentialite">politique de confidentialité</Link> et la{' '}
          <Link href="/legal/cookies">politique de cookies</Link>.
        </p>
      </section>
      <section>
        <h2>Nous contacter</h2>
        <p>
          Pour une question, un signalement ou une demande, ouvre un ticket sur{' '}
          <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
            le dépôt GitHub de Saturn
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}
