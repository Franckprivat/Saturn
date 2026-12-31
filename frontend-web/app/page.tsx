import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SaturnLogo } from '@/components/SaturnLogo';
import { HeaderAction, LandingActions } from '@/components/LandingActions';
import { SendIcon, UsersIcon, VideoIcon, MicIcon } from '@/components/Icons';
import shotConversation from '@/public/landing/conversation.jpg';
import shotGroup from '@/public/landing/groupe.jpg';
import shotCommunity from '@/public/landing/communaute.jpg';

const GITHUB_URL = 'https://github.com/Franckprivat/Saturn';

// Ce qu'on peut faire dans Saturn, en une phrase chacun
const FEATURES: { title: string; text: string; icon: ReactNode }[] = [
  {
    title: 'Messages privés',
    text: 'Écris à tes proches en temps réel, avec les accusés de lecture et les messages vocaux.',
    icon: <SendIcon size={20} />,
  },
  {
    title: 'Groupes',
    text: 'Un groupe par projet ou par bande d’amis, avec réponses, réactions et messages épinglés.',
    icon: <UsersIcon size={20} />,
  },
  {
    title: 'Communautés',
    text: 'Des salons textuels et vocaux rangés par catégorie, des rôles et des invitations.',
    icon: <MicIcon size={20} />,
  },
  {
    title: 'Appels vidéo',
    text: 'Appelle en audio ou en vidéo directement depuis le navigateur, sans rien installer.',
    icon: <VideoIcon size={20} />,
  },
];

// Vraies captures de l'application (compte démo), pas de maquettes.
const TOUR: { title: string; text: string; image: StaticImageData; alt: string }[] = [
  {
    title: 'Des groupes pour s’organiser',
    text: 'Un groupe pour le projet, un autre pour le week-end. On répond à un message précis, on réagit, on épingle ce qui compte pour ne pas le perdre.',
    image: shotGroup,
    alt: 'Conversation de groupe « Projet Saturn » avec quatre membres',
  },
  {
    title: 'Des communautés pour les plus grands groupes',
    text: 'Des salons textuels et vocaux rangés par catégorie, des rôles, des liens d’invitation qui expirent, et de quoi modérer.',
    image: shotCommunity,
    alt: 'Communauté « Dev & Café » avec ses salons et la liste des membres',
  },
];

const STACK = ['Next.js', 'Tailwind', 'NestJS', 'PostgreSQL', 'Prisma', 'Socket.IO', 'WebRTC', 'Docker', 'Expo'];

function Screenshot({ image, alt, priority = false }: { image: StaticImageData; alt: string; priority?: boolean }) {
  return (
    <div className="rounded-xl overflow-hidden border border-[rgba(60,52,40,0.14)] bg-white shadow-[0_12px_40px_rgba(60,52,40,0.12)]">
      <Image src={image} alt={alt} priority={priority} unoptimized className="w-full h-auto block" />
    </div>
  );
}

function SectionTitle({ eyebrow, title, id }: { eyebrow: string; title: string; id?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-semibold uppercase tracking-wider text-[#C96442]">{eyebrow}</p>
      <h2 id={id} className="mt-2 font-display text-3xl sm:text-4xl font-semibold leading-tight">
        {title}
      </h2>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F5F4EE] text-[#2B2A27] overflow-x-hidden">
      {/* ── En-tête ── */}
      <header className="sticky top-0 z-20 bg-[#F5F4EE]/95 backdrop-blur border-b border-[rgba(60,52,40,0.08)]">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-5 sm:px-8 py-3">
          <Link href="/" className="flex items-center gap-2" aria-label="Saturn, accueil">
            <SaturnLogo size={40} tone="dark" />
            <span className="font-display font-semibold text-xl tracking-tight">Saturn</span>
          </Link>
          <nav className="flex items-center gap-6 text-[15px] font-semibold text-[#6B655C]">
            <a href="#fonctionnalites" className="hidden md:inline hover:text-[#2B2A27] transition-colors">
              Fonctionnalités
            </a>
            <a href="#apercu" className="hidden md:inline hover:text-[#2B2A27] transition-colors">
              Aperçu
            </a>
            <a href="#projet" className="hidden md:inline hover:text-[#2B2A27] transition-colors">
              Le projet
            </a>
            <HeaderAction />
          </nav>
        </div>
      </header>

      <main>
        {/* ── Intro ── */}
        <section className="max-w-6xl mx-auto grid lg:grid-cols-[1fr_1.2fr] gap-12 lg:gap-16 items-center px-5 sm:px-8 pt-14 sm:pt-20 pb-20">
          <div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.1]">
              Tes discussions, au même endroit.
            </h1>
            <p className="mt-6 text-lg sm:text-xl text-[#6B655C] leading-relaxed max-w-xl">
              Saturn est une messagerie simple pour écrire à tes proches, t’organiser en groupe, réunir une
              communauté et t’appeler en vidéo.
            </p>
            <div className="mt-9">
              <LandingActions />
            </div>
          </div>

          <Screenshot image={shotConversation} alt="Conversation privée avec Léa dans Saturn" priority />
        </section>

        {/* ── Fonctionnalités ── */}
        <section
          aria-labelledby="fonctionnalites"
          className="bg-[#FBFAF7] border-y border-[rgba(60,52,40,0.08)] scroll-mt-16"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20">
            <SectionTitle id="fonctionnalites" eyebrow="Fonctionnalités" title="Tout ce qu’il faut pour discuter" />
            <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f) => (
                <li key={f.title} className="rounded-xl bg-white border border-[rgba(60,52,40,0.10)] p-6">
                  <div className="w-11 h-11 rounded-lg flex items-center justify-center bg-[#C96442]/10 text-[#C96442]">
                    {f.icon}
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold">{f.title}</h3>
                  <p className="mt-2 text-[15px] text-[#6B655C] leading-relaxed">{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Aperçu ── */}
        <section aria-labelledby="apercu" className="max-w-6xl mx-auto px-5 sm:px-8 py-20 scroll-mt-16">
          <SectionTitle id="apercu" eyebrow="Aperçu" title="À quoi ça ressemble" />
          <div className="mt-14 flex flex-col gap-20">
            {TOUR.map((item, i) => (
              <div
                key={item.title}
                className={`grid gap-8 lg:gap-14 items-center ${i % 2 === 1 ? 'lg:grid-cols-[1.4fr_1fr]' : 'lg:grid-cols-[1fr_1.4fr]'}`}
              >
                <div className={i % 2 === 1 ? 'lg:order-2' : ''}>
                  <h3 className="font-display text-2xl font-semibold">{item.title}</h3>
                  <p className="mt-4 text-lg text-[#6B655C] leading-relaxed">{item.text}</p>
                </div>
                <Screenshot image={item.image} alt={item.alt} />
              </div>
            ))}
          </div>
        </section>

        {/* ── Le projet (pour les curieux et les recruteurs) ── */}
        <section
          aria-labelledby="projet"
          className="bg-[#FBFAF7] border-y border-[rgba(60,52,40,0.08)] scroll-mt-16"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20 grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <SectionTitle id="projet" eyebrow="Le projet" title="Fait seul, pendant mon master" />
              <p className="mt-6 text-lg text-[#6B655C] leading-relaxed">
                J’ai conçu et développé Saturn de bout en bout : le serveur, l’interface web et l’application
                mobile. Le code est ouvert, n’hésite pas à y jeter un œil et à me dire ce que tu en penses.
              </p>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-6 font-semibold text-[#C96442] hover:underline"
              >
                Lire le code sur GitHub →
              </a>
            </div>
            <div className="space-y-4 text-[#6B655C] leading-relaxed">
              <p>
                Le serveur tourne sous NestJS avec PostgreSQL et Prisma. Les messages, les accusés de lecture et
                la présence passent en temps réel par Socket.IO, et les appels audio et vidéo par WebRTC.
              </p>
              <p>
                L’interface web est en Next.js et Tailwind, l’application mobile en React Native avec Expo. Le
                tout se lance avec Docker derrière Nginx.
              </p>
              <ul className="flex flex-wrap gap-2 pt-2" aria-label="Technologies utilisées">
                {STACK.map((t) => (
                  <li
                    key={t}
                    className="px-3 py-1 rounded-full text-sm font-semibold text-[#2B2A27] bg-white border border-[rgba(60,52,40,0.12)]"
                  >
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ── Dernier appel ── */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-20">
          <div className="rounded-2xl bg-[#2B2A27] text-white px-6 sm:px-12 py-14 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-semibold">Envie d’essayer ?</h2>
              <p className="mt-3 text-lg text-white/75">
                L’inscription est gratuite et prend moins d’une minute.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl text-white font-bold text-[15px] bg-[#C96442] hover:bg-[#B5573A] transition-colors"
              >
                Créer un compte
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl font-bold text-[15px] text-white border border-white/30 hover:border-white transition-colors"
              >
                Se connecter
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[rgba(60,52,40,0.08)]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-sm text-[#6B655C]">
          <p>Saturn, un projet personnel de Franck.</p>
          <nav className="flex flex-wrap gap-5 font-semibold">
            <Link href="/login" className="hover:text-[#2B2A27]">Se connecter</Link>
            <Link href="/signup" className="hover:text-[#2B2A27]">Créer un compte</Link>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#2B2A27]">
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
