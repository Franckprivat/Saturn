import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/og/pages';
import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  Check,
  EyeOff,
  KeyRound,
  Mic,
  Moon,
  Paperclip,
  QrCode,
  Smartphone,
} from 'lucide-react';
import { SitePage, PageHero } from '@/components/landing/SitePage';
import {
  CallIllustration,
  CommunityIllustration,
  RealtimeIllustration,
  ThemesIllustration,
} from '@/components/landing/Illustrations';
import shotGroup from '@/public/landing/groupe.jpg';

export const metadata: Metadata = pageMetadata('features');

// Les grandes fonctionnalités, une par bloc
const MAIN: { id: string; title: string; text: string; points: string[]; visual: ReactNode }[] = [
  {
    id: 'discussions',
    title: 'Des conversations en temps réel',
    text: 'Écrivez à vos proches et recevez leurs réponses à l’instant, sur ordinateur comme sur téléphone.',
    points: [
      'Accusés de lecture et « en train d’écrire »',
      'Présence en ligne et dernière connexion',
      'Répondre à un message précis, réagir d’un émoji',
      'Supprimer un message pour soi ou pour tout le monde',
    ],
    visual: <RealtimeIllustration />,
  },
  {
    id: 'groupes',
    title: 'Des groupes qui restent clairs',
    text: 'Un groupe pour le projet, un autre pour le week-end, avec tout ce qu’il faut pour ne rien perdre.',
    points: [
      'Messages épinglés en haut de la discussion',
      'Chuchotements : un message que seule une personne voit',
      'Infos du groupe et médias partagés',
      'Une couleur et un fond pour chaque discussion',
    ],
    visual: (
      <div className="rounded-[1.75rem] overflow-hidden border border-[rgba(60,52,40,0.14)] bg-white shadow-[0_24px_60px_rgba(60,52,40,0.14)]">
        <Image src={shotGroup} alt="Conversation de groupe « Projet Saturn » avec quatre membres" unoptimized className="w-full h-auto block" />
      </div>
    ),
  },
  {
    id: 'communautes',
    title: 'Des communautés pour voir grand',
    text: 'Réunissez votre association, votre promo ou vos passions dans un espace organisé, avec ses salons et ses règles.',
    points: [
      'Salons textuels et vocaux rangés par catégorie',
      'Rôles : propriétaire, admins et membres',
      'Liens d’invitation qui expirent, demandes d’adhésion',
      'De quoi modérer : exclure, bannir, gérer les rôles',
    ],
    visual: <CommunityIllustration />,
  },
  {
    id: 'appels',
    title: 'La voix et la vidéo, sans installation',
    text: 'Appelez directement depuis la discussion, sur le web comme sur mobile, et retrouvez tous vos appels dans le journal.',
    points: [
      'Appels audio et vidéo dans le navigateur et sur mobile',
      'Journal des appels, avec les appels manqués',
      'Couper le micro ou la caméra en un geste',
    ],
    visual: <CallIllustration />,
  },
  {
    id: 'personnalisation',
    title: 'Une interface à votre image',
    text: 'Choisissez l’ambiance qui vous ressemble et retrouvez-la sur tous vos appareils.',
    points: [
      'Thèmes clairs et sombres : Amber, Dark, Midnight, Forest…',
      'Couleur d’accent au choix',
      'Fonds de discussion, ou votre propre image',
    ],
    visual: <ThemesIllustration />,
  },
];

// Le reste, en bref
const MORE: { title: string; text: string; icon: ReactNode }[] = [
  { title: 'Messages vocaux', text: 'Enregistrez un message vocal quand c’est plus simple à dire qu’à écrire.', icon: <Mic size={22} /> },
  { title: 'Pièces jointes', text: 'Photos, vidéos, audio et PDF, envoyés directement dans la discussion.', icon: <Paperclip size={22} /> },
  { title: 'Profil à partager', text: 'Un QR code et un lien pour être ajouté en ami en quelques secondes.', icon: <QrCode size={22} /> },
  { title: 'Activité', text: 'Demandes d’amis, invitations et appels manqués, réunis au même endroit.', icon: <Bell size={22} /> },
  { title: 'Chuchotements', text: 'Dans un groupe, un message visible par une seule personne.', icon: <EyeOff size={22} /> },
  { title: 'Thème sombre', text: 'Pour écrire le soir sans se fatiguer les yeux, sur le site et le mobile.', icon: <Moon size={22} /> },
  { title: 'Application mobile', text: 'Vos discussions sur iPhone et Android, synchronisées avec le web.', icon: <Smartphone size={22} /> },
  { title: 'Compte protégé', text: 'Connexion par pseudo ou e-mail, mot de passe robuste et sessions sécurisées.', icon: <KeyRound size={22} /> },
];

export default function FeaturesPage() {
  return (
    <SitePage>
      <PageHero
        eyebrow="Fonctionnalités"
        title="Tout pour rester en contact"
        text="Discussions, groupes, communautés et appels : tout ce que Saturn vous permet de faire, sur le web et sur mobile."
      />

      {/* Raccourcis vers chaque bloc */}
      <nav aria-label="Aller à une fonctionnalité" className="max-w-7xl mx-auto px-5 sm:px-8 -mt-4 mb-6">
        <ul className="flex flex-wrap gap-2">
          {MAIN.map((m) => (
            <li key={m.id}>
              <a
                href={`#${m.id}`}
                className="inline-flex px-4 py-2 rounded-full bg-white border border-[rgba(60,52,40,0.12)] text-[15px] font-semibold hover:border-[#2B2A27] transition-colors"
              >
                {m.title.replace(/^Des? |^Une /, '').replace(/^./, (c) => c.toUpperCase())}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col gap-8 lg:gap-10">
        {MAIN.map((m, i) => (
          <section
            key={m.id}
            id={m.id}
            aria-labelledby={`${m.id}-titre`}
            className={`scroll-mt-24 rounded-[2rem] grid lg:grid-cols-2 gap-10 lg:gap-14 items-center p-6 sm:p-10 lg:p-14 ${
              i % 2 === 0 ? 'bg-white border border-[rgba(60,52,40,0.08)]' : 'bg-[#EFEDE4]'
            }`}
          >
            <div className={i % 2 === 1 ? 'lg:order-2' : ''}>
              <h2 id={`${m.id}-titre`} className="font-display text-[1.75rem] sm:text-4xl lg:text-[2.75rem] font-semibold leading-[1.08] tracking-tight">
                {m.title}
              </h2>
              <p className="mt-5 text-lg text-[#6B655C] leading-relaxed max-w-lg">{m.text}</p>
              <ul className="mt-7 space-y-3">
                {m.points.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-[17px]">
                    <span className="mt-0.5 w-6 h-6 shrink-0 rounded-full bg-[#9D5A14]/12 text-[#9D5A14] flex items-center justify-center">
                      <Check size={15} strokeWidth={3} aria-hidden />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            {m.visual}
          </section>
        ))}
      </div>

      {/* Et aussi */}
      <section aria-labelledby="et-aussi" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
        <h2 id="et-aussi" className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight">
          Et bien plus encore
        </h2>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {MORE.map((f) => (
            <li key={f.title} className="rounded-[1.5rem] bg-white border border-[rgba(60,52,40,0.10)] p-6">
              <span className="w-12 h-12 rounded-2xl bg-[#F3E6D6] text-[#8A4F17] flex items-center justify-center" aria-hidden>
                {f.icon}
              </span>
              <h3 className="mt-5 font-display text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-[15px] text-[#6B655C] leading-relaxed">{f.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="max-w-3xl mx-auto px-5 sm:px-8 pb-20 lg:pb-28 text-center">
        <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight">Rejoignez Saturn dès aujourd’hui</h2>
        <p className="mt-4 text-lg text-[#6B655C]">Créez votre compte et invitez vos proches en quelques secondes.</p>
        <Link href="/signup" className="landing-pill landing-pill-primary landing-pill-lg mt-8">
          Créer un compte <ArrowRight size={20} aria-hidden />
        </Link>
      </section>
    </SitePage>
  );
}
