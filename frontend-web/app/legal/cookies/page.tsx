import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/og/pages';
import Link from 'next/link';
import { LegalPage } from '@/components/landing/LegalPage';

export const metadata: Metadata = pageMetadata('cookies');

export default function CookiesPage() {
  return (
    <LegalPage title="Politique de cookies" updated="31 décembre 2026">
      <section>
        <h2>En bref</h2>
        <p>
          Saturn n’utilise aucun cookie publicitaire, aucun outil de mesure d’audience et aucun traceur tiers. Les
          seuls cookies servent à te garder connecté. Ils sont indispensables au service, c’est pourquoi aucun
          bandeau ne te demande ton accord.
        </p>
      </section>
      <section>
        <h2>Cookies de connexion</h2>
        <ul>
          <li>
            <strong>better-auth.session_token</strong> : identifie ta session une fois connecté. Il expire au bout
            de 7 jours sans activité ou dès que tu te déconnectes.
          </li>
          <li>
            <strong>better-auth.session_data</strong> : garde une copie de ta session pendant 5 minutes pour
            éviter de la redemander au serveur à chaque page.
          </li>
        </ul>
        <p>En HTTPS, leur nom commence par « __Secure- ».</p>
      </section>
      <section>
        <h2>Stockage local de ton navigateur</h2>
        <p>
          Quelques réglages restent seulement sur ton appareil, dans le stockage local du navigateur, et ne sont
          jamais envoyés à un tiers : le thème choisi, les surnoms que tu donnes à tes contacts, les préférences de
          chaque conversation, les messages que tu as masqués pour toi et l’historique récent de tes appels.
        </p>
      </section>
      <section>
        <h2>Les effacer</h2>
        <p>
          Tu peux supprimer les cookies et le stockage local depuis les réglages de ton navigateur. Tu seras alors
          déconnecté et tes réglages locaux reviendront à leur valeur par défaut.
        </p>
        <p>
          Pour le reste de tes données, voir la{' '}
          <Link href="/legal/confidentialite">politique de confidentialité</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
