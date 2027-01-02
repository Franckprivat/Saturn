import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/og/pages';
import { JsonLd } from '@/components/seo/JsonLd';
import { faqSchema, organizationSchema, softwareSchema, websiteSchema } from '@/lib/seo/schema';
import { ArrowRight } from 'lucide-react';
import { LandingActions } from '@/components/landing/LandingActions';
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
    title: ['Des messages', 'en temps réel'],
    text: 'Chaque message arrive à l’instant. Accusés de lecture, présence en ligne et indicateur de saisie gardent la conversation vivante.',
    visual: <RealtimeIllustration />,
    link: { label: 'Les discussions', href: '/fonctionnalites#discussions' },
  },
  {
    title: ['Des groupes', 'qui avancent'],
    text: 'Répondez à un message précis, réagissez, épinglez l’essentiel : vos projets restent clairs, même à plusieurs.',
    visual: <Screenshot image={shotGroup} alt="Conversation de groupe « Projet Saturn » avec quatre membres" />,
    link: { label: 'Les groupes', href: '/fonctionnalites#groupes' },
  },
  {
    title: ['Des communautés', 'bien organisées'],
    text: 'Salons textuels et vocaux rangés par catégorie, rôles, invitations et modération : tout pour animer un grand collectif.',
    visual: <CommunityIllustration />,
    link: { label: 'Les communautés', href: '/fonctionnalites#communautes' },
  },
  {
    title: ['Exprimez-vous', 'librement'],
    text: 'Réactions, photos, documents et messages vocaux : dites-le comme vous le voulez.',
    visual: <ExpressIllustration />,
  },
  {
    title: ['Une interface', 'à votre image'],
    text: 'Thème clair ou sombre, couleur d’accent, fond de discussion : Saturn s’adapte à vous, sur tous vos appareils.',
    visual: <ThemesIllustration />,
    link: { label: 'La personnalisation', href: '/fonctionnalites#personnalisation' },
  },
];

// Les publics de Saturn, chacun avec un lien pour aller plus loin
const AUDIENCES: { title: string; text: string; href: string; cta: string }[] = [
  {
    title: 'Vos proches',
    text: 'Famille et amis dans une messagerie simple et agréable, sur ordinateur comme sur téléphone.',
    href: '/fonctionnalites#discussions',
    cta: 'Les discussions',
  },
  {
    title: 'Vos équipes',
    text: 'Un groupe par projet, un appel vidéo en un geste, les fichiers au même endroit que les messages.',
    href: '/fonctionnalites#groupes',
    cta: 'Les groupes',
  },
  {
    title: 'Associations et clubs',
    text: 'Un salon par activité, des rôles pour le bureau et des invitations par lien pour vos membres.',
    href: '/blog/organiser-une-association-avec-saturn',
    cta: 'Le guide associations',
  },
  {
    title: 'Communautés',
    text: 'Des salons textuels et vocaux rangés par catégorie pour réunir des centaines de passionnés.',
    href: '/fonctionnalites#communautes',
    cta: 'Les communautés',
  },
];

// Questions fréquentes : affichées sur la page et balisées pour les moteurs
const HOME_FAQ: { q: string; a: string }[] = [
  {
    q: 'Qu’est-ce que Saturn ?',
    a: 'Saturn est une application de messagerie qui réunit discussions privées, groupes, communautés avec salons textuels et vocaux, et appels audio et vidéo.',
  },
  {
    q: 'Saturn fonctionne-t-il sur ordinateur et sur téléphone ?',
    a: 'Oui. Saturn s’utilise dans le navigateur, sans installation, et en application mobile pour iOS et Android. Tout est synchronisé en temps réel.',
  },
  {
    q: 'Peut-on passer des appels vidéo avec Saturn ?',
    a: 'Oui. Un appel audio ou vidéo se lance depuis n’importe quelle discussion, et les communautés disposent de salons vocaux.',
  },
  {
    q: 'Saturn convient-il à une association ou à un club ?',
    a: 'Oui. Une communauté Saturn range les échanges par salons, donne des rôles aux responsables et permet d’inviter les membres par un lien.',
  },
  {
    q: 'Mes données sont-elles utilisées pour de la publicité ?',
    a: 'Non. Saturn n’affiche aucune publicité et n’utilise aucun traceur tiers. Les détails sont dans la politique de confidentialité.',
  },
];

export default function LandingPage() {
  return (
    <SitePage>
      <JsonLd data={[organizationSchema(), websiteSchema(), softwareSchema(), faqSchema(HOME_FAQ)]} />
      {/* ── Grand titre ── */}
      <section className="max-w-7xl mx-auto grid lg:grid-cols-[1fr_1.15fr] gap-12 lg:gap-16 items-center px-5 sm:px-8 pt-12 sm:pt-20 pb-16 lg:pb-24">
        <div>
          <h1 className="font-display text-[2.1rem] sm:text-5xl lg:text-[3.2rem] font-semibold leading-[1.05] tracking-tight">
            Vos conversations, enfin réunies
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-[#6B655C] leading-relaxed max-w-xl">
            Discussions privées, groupes, communautés et appels vidéo : Saturn réunit vos proches, vos équipes et vos
            collectifs, sur le web et sur mobile.
          </p>
          <div className="mt-9">
            <LandingActions />
          </div>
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
              Passez de l’écrit à la vidéo en un geste
            </h2>
            <p className="mt-6 text-lg text-[#5C5247] leading-relaxed max-w-lg">
              Lancez un appel audio ou vidéo depuis n’importe quelle discussion, directement dans le navigateur ou
              sur mobile.
            </p>
            <Link href="/fonctionnalites#appels" className="landing-pill landing-pill-dark mt-8">
              Découvrir les appels <ArrowRight size={18} aria-hidden />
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
              Sur tous vos écrans, sans coupure
            </h2>
            <p className="mt-6 text-lg text-[#6B655C] leading-relaxed max-w-lg">
              Vos messages, vos photos et vos communautés vous suivent sur tous vos écrans, synchronisés en temps
              réel.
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
            Ce que vous pouvez faire avec Saturn
          </h2>
          <FeatureCarousel slides={SLIDES} />
          <div className="mt-10 text-center">
            <Link href="/fonctionnalites" className="landing-pill landing-pill-outline">
              Voir toutes les fonctionnalités <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Pour qui ── */}
      <section aria-labelledby="pour-qui" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <h2 id="pour-qui" className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight max-w-3xl">
          Pensé pour chaque cercle de votre vie
        </h2>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {AUDIENCES.map((a) => (
            <li key={a.title}>
              <Link
                href={a.href}
                className="group h-full flex flex-col rounded-[1.5rem] bg-white border border-[rgba(60,52,40,0.10)] p-6 hover:shadow-[0_16px_40px_rgba(60,52,40,0.10)] transition-shadow"
              >
                <h3 className="font-display text-xl font-semibold">{a.title}</h3>
                <p className="mt-3 text-[15px] text-[#6B655C] leading-relaxed flex-1">{a.text}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 font-semibold text-[#9D5A14]">
                  {a.cta} <ArrowRight size={16} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Questions fréquentes ── */}
      <section aria-labelledby="faq" className="bg-white border-y border-[rgba(60,52,40,0.08)]">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
          <h2 id="faq" className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">Questions fréquentes</h2>
          <div className="mt-8 divide-y divide-[rgba(60,52,40,0.12)] border-y border-[rgba(60,52,40,0.12)]">
            {HOME_FAQ.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="cursor-pointer list-none flex items-center justify-between gap-4 font-semibold text-[17px]">
                  {f.q}
                  <span aria-hidden className="text-[#9D5A14] text-2xl leading-none transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-[17px] leading-relaxed text-[#4A453E]">{f.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-8 text-[17px] text-[#6B655C]">
            D’autres questions ?{' '}
            <Link href="/aide" className="font-semibold text-[#9D5A14] underline underline-offset-4">Consultez le Help Center</Link>
          </p>
        </div>
      </section>

      {/* ── Dernier appel ── */}
      <section className="max-w-3xl mx-auto px-5 sm:px-8 py-20 lg:py-28 text-center">
        <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight">Rejoignez Saturn dès aujourd’hui</h2>
        <p className="mt-4 text-lg text-[#6B655C]">Créez votre compte et invitez vos proches en quelques secondes.</p>
        <Link href="/signup" className="landing-pill landing-pill-primary landing-pill-lg mt-8">
          Créer un compte <ArrowRight size={20} aria-hidden />
        </Link>
      </section>
    </SitePage>
  );
}
