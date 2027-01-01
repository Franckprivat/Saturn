import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { ArrowRight, Moon, Bell, EyeOff } from 'lucide-react';
import { SiteFooter, GITHUB_URL } from '@/components/SiteFooter';
import { LandingActions } from '@/components/LandingActions';
import { LandingHeader } from '@/components/landing/LandingHeader';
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

// Dernières fonctionnalités arrivées dans Saturn
const NEWS: { tag: string; title: string; text: string; icon: React.ReactNode; tint: string }[] = [
  {
    tag: 'Application mobile',
    title: 'Le thème sombre arrive sur téléphone',
    text: 'Dark, Midnight ou Forest : l’application mobile reprend les thèmes du site, à choisir dans Apparence.',
    icon: <Moon size={28} />,
    tint: 'bg-[#2B2A27] text-[#F5D7B0]',
  },
  {
    tag: 'Nouveauté',
    title: 'Un écran Activité pour ne rien rater',
    text: 'Demandes d’amis, invitations dans une communauté et appels manqués, réunis au même endroit.',
    icon: <Bell size={28} />,
    tint: 'bg-[#F3E6D6] text-[#8A4F17]',
  },
  {
    tag: 'Groupes',
    title: 'Chuchotez dans un groupe',
    text: 'Envoie un message que seule une personne du groupe verra, sans quitter la conversation.',
    icon: <EyeOff size={28} />,
    tint: 'bg-[#E9E4F2] text-[#5B4A86]',
  },
];

const STACK = ['Next.js', 'Tailwind', 'NestJS', 'PostgreSQL', 'Prisma', 'Socket.IO', 'WebRTC', 'Docker', 'Expo'];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F5F4EE] text-[#2B2A27] overflow-x-clip">
      <LandingHeader />

      <main>
        {/* ── Grand titre ── */}
        <section className="max-w-7xl mx-auto grid lg:grid-cols-[1fr_1.15fr] gap-12 lg:gap-16 items-center px-5 sm:px-8 pt-12 sm:pt-20 pb-16 lg:pb-24">
          <div>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-semibold leading-[1.02] tracking-tight">
              Discutez avec ceux qui comptent
            </h1>
            <p className="mt-6 text-lg sm:text-xl text-[#6B655C] leading-relaxed max-w-xl">
              Écris à tes proches, organise-toi en groupe, réunis ta communauté et appelle en vidéo, gratuitement*,
              depuis ton navigateur ou ton téléphone.
            </p>
            <div className="mt-9">
              <LandingActions />
            </div>
            <p className="mt-6 text-sm text-[#9C968B]">* Sans publicité et sans abonnement. Saturn est un projet personnel.</p>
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

        {/* ── Accroche ── */}
        <section className="max-w-4xl mx-auto px-5 sm:px-8 py-16 lg:py-24 text-center">
          <p className="font-display text-2xl sm:text-3xl lg:text-4xl font-medium leading-snug">
            Saturn te permet de rester proche des gens qui comptent, de parler librement et de t’organiser
            simplement, où qu’ils soient.
          </p>
        </section>

        {/* ── Appels ── */}
        <section id="fonctionnalites" className="max-w-7xl mx-auto px-5 sm:px-8 scroll-mt-20">
          <div className="rounded-[2rem] bg-[#F3E6D6] grid lg:grid-cols-2 gap-10 lg:gap-14 items-center p-6 sm:p-10 lg:p-16">
            <div>
              <h2 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.05] tracking-tight">
                Ne manquez rien grâce aux appels audio et vidéo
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
              <h2 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.05] tracking-tight">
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
          </div>
        </section>

        {/* ── Nouveautés ── */}
        <section id="nouveautes" aria-labelledby="nouveautes-titre" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 scroll-mt-20">
          <div className="max-w-2xl">
            <h2 id="nouveautes-titre" className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">
              Quoi de neuf ?
            </h2>
            <p className="mt-4 text-lg text-[#6B655C] leading-relaxed">
              Les dernières nouveautés de Saturn, pour rester en contact encore plus facilement.
            </p>
          </div>
          <ul className="mt-12 grid gap-6 md:grid-cols-3">
            {NEWS.map((n) => (
              <li key={n.title} className="group rounded-[1.5rem] bg-white border border-[rgba(60,52,40,0.10)] overflow-hidden flex flex-col">
                <div className={`h-28 md:h-40 flex items-center justify-center ${n.tint}`}>
                  <span className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center">{n.icon}</span>
                </div>
                <div className="p-6 flex flex-col flex-1">
                  <p className="text-sm font-semibold text-[#C17629]">{n.tag}</p>
                  <h3 className="mt-2 font-display text-xl font-semibold leading-snug">{n.title}</h3>
                  <p className="mt-3 text-[15px] text-[#6B655C] leading-relaxed flex-1">{n.text}</p>
                  <a
                    href={`${GITHUB_URL}/commits/main`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center gap-1.5 font-semibold text-[#2B2A27] hover:text-[#C17629] transition-colors"
                  >
                    Voir les changements <ArrowRight size={16} aria-hidden />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* ── Le projet (pour les curieux et les recruteurs) ── */}
        <section id="projet" aria-labelledby="projet-titre" className="max-w-7xl mx-auto px-5 sm:px-8 scroll-mt-20">
          <div className="rounded-[2rem] bg-[#2B2A27] text-white grid lg:grid-cols-2 gap-10 lg:gap-16 p-6 sm:p-10 lg:p-16">
            <div>
              <h2 id="projet-titre" className="font-display text-4xl sm:text-5xl font-semibold leading-[1.05] tracking-tight">
                Fait seul,
                <br />
                <span className="text-[#E3A765]">pendant mon master</span>
              </h2>
              <p className="mt-6 text-lg text-white/75 leading-relaxed max-w-lg">
                J’ai conçu et développé Saturn de bout en bout : le serveur, l’interface web et l’application mobile.
                Le code est ouvert, n’hésite pas à y jeter un œil et à me dire ce que tu en penses.
              </p>
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="landing-pill landing-pill-light mt-8">
                Lire le code sur GitHub <ArrowRight size={18} aria-hidden />
              </a>
            </div>
            <div className="space-y-4 text-white/75 leading-relaxed lg:pt-2">
              <p>
                Le serveur tourne sous NestJS avec PostgreSQL et Prisma. Les messages, les accusés de lecture et la
                présence passent en temps réel par Socket.IO, et les appels audio et vidéo par WebRTC.
              </p>
              <p>
                L’interface web est en Next.js et Tailwind, l’application mobile en React Native avec Expo. Le tout
                se lance avec Docker derrière Nginx.
              </p>
              <ul className="flex flex-wrap gap-2 pt-2" aria-label="Technologies utilisées">
                {STACK.map((t) => (
                  <li key={t} className="px-3 py-1 rounded-full text-sm font-semibold bg-white/10 border border-white/15">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ── Dernier appel ── */}
        <section className="max-w-3xl mx-auto px-5 sm:px-8 py-20 lg:py-28 text-center">
          <h2 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">Envie d’essayer ?</h2>
          <p className="mt-4 text-lg text-[#6B655C]">L’inscription est gratuite et prend moins d’une minute.</p>
          <Link href="/signup" className="landing-pill landing-pill-primary landing-pill-lg mt-8">
            Créer un compte <ArrowRight size={20} aria-hidden />
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
