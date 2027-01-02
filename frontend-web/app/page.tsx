import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/og/pages';
import { ArrowRight } from 'lucide-react';
import { LandingActions } from '@/components/LandingActions';
import { SitePage } from '@/components/landing/SitePage';
import { FeatureCarousel, type Slide } from '@/components/landing/FeatureCarousel';
import {
  CallIllustration,
  CommunityIllustration,
  ExpressIllustration,
  RealtimeIllustration,
  ThemesIllustration,
} from '@/components/landing/Illustrations';
import shotConversation from '@/public/landing/conversation.jpg';
import shotGroup from '@/public/landing/groupe.jpg';
import shotCommunity from '@/public/landing/communaute.jpg';

/*
 * Page d'accueil. L'enchaînement s'inspire des grandes pages de messageries :
 * un grand titre, une phrase d'accroche, de grands blocs de fonctionnalités,
 * un carrousel, les nouveautés et un pied de page en colonnes.
 * Tout est propre à Saturn : textes, captures, illustrations et couleurs (ambre).
 */

export const metadata: Metadata = pageMetadata('home');

// Vraies captures de l'application (compte démo), pas de maquettes.
function Screenshot({ image, alt, priority = false }: { image: StaticImageData; alt: string; priority?: boolean }) {
  return (
    <div className="rounded-2xl overflow-hidden border border-[rgba(60,52,40,0.14)] bg-white shadow-[0_24px_60px_rgba(60,52,40,0.16)]">
      <Image src={image} alt={alt} priority={priority} unoptimized className="w-full h-auto block" />
    </div>
  );
}

const SLIDES: Slide[] = [
  {
    title: ['Discutez', 'en temps réel'],
    text: 'Les messages arrivent à l’instant. Tu vois quand ton ami écrit, quand il est en ligne et quand il a lu ton message.',
    visual: <RealtimeIllustration />,
  },
  {
    title: ['Restez en contact', 'avec vos groupes'],
    text: 'Un groupe pour le projet, un autre pour le week-end. On répond à un message précis, on réagit et on épingle ce qui compte pour ne pas le perdre.',
    visual: <Screenshot image={shotGroup} alt="Conversation de groupe « Projet Saturn » avec quatre membres" />,
  },
  {
    title: ['Réunissez', 'votre communauté'],
    text: 'Pour les plus grands groupes : des salons textuels et vocaux rangés par catégorie, des rôles, des liens d’invitation qui expirent et de quoi modérer.',
    visual: <CommunityIllustration />,
  },
  {
    title: ['Dites ce que', 'vous pensez'],
    text: 'Réagis d’un émoji, envoie une photo ou enregistre un message vocal quand c’est plus simple de le dire que de l’écrire.',
    visual: <ExpressIllustration />,
  },
  {
    title: ['Une appli', 'à votre image'],
    text: 'Choisis ton thème, clair ou sombre, ta couleur d’accent et le fond de tes discussions. Saturn s’adapte à toi, sur ordinateur comme sur téléphone.',
    visual: <ThemesIllustration />,
  },
];

export default function LandingPage() {
  return (
    <SitePage>
      {/* ── Grand titre ── */}
      <section className="max-w-7xl mx-auto grid lg:grid-cols-[1fr_1.15fr] gap-12 lg:gap-16 items-center px-5 sm:px-8 pt-12 sm:pt-20 pb-16 lg:pb-24">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.05] tracking-tight">
            Discutez avec ceux qui comptent
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-[#6B655C] leading-relaxed max-w-xl">
            Écris à tes proches, organise-toi en groupe, réunis ta communauté et appelle en vidéo, gratuitement*,
            depuis ton navigateur ou ton téléphone.
          </p>
          <div className="mt-9">
            <LandingActions />
          </div>
          <p className="mt-6 text-sm text-[#716B62]">* Sans publicité et sans abonnement. Saturn est un projet personnel.</p>
        </div>

        <div className="relative">
          {/* Forme douce derrière la capture */}
          <div
            aria-hidden
            className="absolute -inset-4 sm:-inset-8 rounded-[2.5rem] bg-gradient-to-br from-[#F0D9BD] via-[#F5E7D4] to-transparent"
          />
          <div className="relative">
            <Screenshot image={shotConversation} alt="Conversation privée avec Léa dans Saturn" priority />
          </div>
        </div>
      </section>

      {/* ── Appels ── */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="rounded-[2rem] bg-[#F3E6D6] grid lg:grid-cols-2 gap-10 lg:gap-14 items-center p-6 sm:p-10 lg:p-16">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold leading-[1.05] tracking-tight">
              Appelez en audio ou en vidéo
            </h2>
            <p className="mt-6 text-lg text-[#5C5247] leading-relaxed max-w-lg">
              Un coup de fil à un ami ou une réunion avec tout le groupe : appelle en audio ou en vidéo, directement
              depuis une conversation, sans rien installer.
            </p>
            <Link href="/signup" className="landing-pill landing-pill-dark mt-8">
              Essayer les appels <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
          <CallIllustration />
        </div>
      </section>

      {/* ── Grand écran ── */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <div className="grid lg:grid-cols-[1.2fr_1fr] gap-10 lg:gap-16 items-center">
          <Screenshot image={shotCommunity} alt="Communauté « Dev & Café » ouverte dans le navigateur" />
          <div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold leading-[1.05] tracking-tight">
              Discutez sur un plus grand écran
            </h2>
            <p className="mt-6 text-lg text-[#6B655C] leading-relaxed max-w-lg">
              Retrouve tes messages, tes photos et tes communautés sur ordinateur, dans le navigateur. Tout reste
              synchronisé avec l’application mobile.
            </p>
            <Link href="/login" prefetch={false} className="landing-pill landing-pill-primary mt-8">
              Ouvrir Saturn sur le web <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Carrousel ── */}
      <section aria-labelledby="carrousel-titre" className="bg-[#EFEDE4] py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <h2 id="carrousel-titre" className="sr-only">
            Ce que tu peux faire avec Saturn
          </h2>
          <FeatureCarousel slides={SLIDES} />
          <div className="mt-10 text-center">
            <Link href="/fonctionnalites" className="landing-pill landing-pill-outline">
              Voir toutes les fonctionnalités <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Dernier appel ── */}
      <section className="max-w-3xl mx-auto px-5 sm:px-8 py-20 lg:py-28 text-center">
        <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight">Envie d’essayer ?</h2>
        <p className="mt-4 text-lg text-[#6B655C]">L’inscription est gratuite et prend moins d’une minute.</p>
        <Link href="/signup" className="landing-pill landing-pill-primary landing-pill-lg mt-8">
          Créer un compte <ArrowRight size={20} aria-hidden />
        </Link>
      </section>
    </SitePage>
  );
}
