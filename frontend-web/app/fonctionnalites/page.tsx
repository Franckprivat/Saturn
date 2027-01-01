import type { Metadata } from 'next';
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

export const metadata: Metadata = {
  title: 'Fonctionnalités · Saturn',
  description: 'Discussions en temps réel, groupes, communautés, appels audio et vidéo, thèmes : tout ce que Saturn sait faire.',
};

// Les grandes fonctionnalités, une par bloc
const MAIN: { id: string; title: string; text: string; points: string[]; visual: ReactNode }[] = [
  {
    id: 'discussions',
    title: 'Des discussions en temps réel',
    text: 'Écris à tes proches et reçois leurs réponses à l’instant, sur ordinateur comme sur téléphone.',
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
    title: 'Des groupes pour s’organiser',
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
    title: 'Des communautés pour les plus grands groupes',
    text: 'Réunis tes amis, ta promo ou tes passions dans un espace rangé, avec ses salons et ses règles.',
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
    title: 'Des appels audio et vidéo',
    text: 'Appelle un ami directement depuis la discussion, sans rien installer, et retrouve tous tes appels dans le journal.',
    points: [
      'Appels audio et vidéo dans le navigateur et sur mobile',
      'Journal des appels, avec les appels manqués',
      'Couper le micro ou la caméra en un geste',
    ],
    visual: <CallIllustration />,
  },
  {
    id: 'personnalisation',
    title: 'Une appli à ton image',
    text: 'Choisis l’ambiance qui te ressemble, et retrouve-la sur tous tes appareils.',
    points: [
      'Thèmes clairs et sombres : Amber, Dark, Midnight, Forest…',
      'Couleur d’accent au choix',
      'Fonds de discussion, ou ta propre image',
    ],
    visual: <ThemesIllustration />,
  },
];

// Le reste, en bref
const MORE: { title: string; text: string; icon: ReactNode }[] = [
  { title: 'Messages vocaux', text: 'Enregistre et envoie un message vocal quand c’est plus simple à dire.', icon: <Mic size={22} /> },
  { title: 'Pièces jointes', text: 'Photos, vidéos, audio et PDF, envoyés directement dans la discussion.', icon: <Paperclip size={22} /> },
  { title: 'Profil à partager', text: 'Un QR code et un lien pour qu’on t’ajoute en ami en quelques secondes.', icon: <QrCode size={22} /> },
  { title: 'Activité', text: 'Demandes d’amis, invitations et appels manqués, réunis au même endroit.', icon: <Bell size={22} /> },
  { title: 'Chuchotements', text: 'Dans un groupe, un message visible par une seule personne.', icon: <EyeOff size={22} /> },
  { title: 'Thème sombre', text: 'Pour écrire le soir sans se fatiguer les yeux, sur le site et le mobile.', icon: <Moon size={22} /> },
  { title: 'Application mobile', text: 'Tes discussions sur iPhone et Android, synchronisées avec le site.', icon: <Smartphone size={22} /> },
  { title: 'Compte protégé', text: 'Connexion par pseudo ou email, mot de passe solide et sessions sécurisées.', icon: <KeyRound size={22} /> },
];

export default function FeaturesPage() {
  return (
    <SitePage>
      <PageHero
        eyebrow="Fonctionnalités"
        title="Tout ce qu’il faut pour rester en contact"
        text="Discussions, groupes, communautés, appels : voici ce que tu peux faire avec Saturn, sur le web et sur ton téléphone."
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
              <h2 id={`${m.id}-titre`} className="font-display text-4xl sm:text-5xl font-semibold leading-[1.05] tracking-tight">
                {m.title}
              </h2>
              <p className="mt-5 text-lg text-[#6B655C] leading-relaxed max-w-lg">{m.text}</p>
              <ul className="mt-7 space-y-3">
                {m.points.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-[17px]">
                    <span className="mt-0.5 w-6 h-6 shrink-0 rounded-full bg-[#C17629]/12 text-[#C17629] flex items-center justify-center">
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
        <h2 id="et-aussi" className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">
          Et aussi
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
        <h2 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">Envie d’essayer ?</h2>
        <p className="mt-4 text-lg text-[#6B655C]">L’inscription est gratuite et prend moins d’une minute.</p>
        <Link href="/signup" className="landing-pill landing-pill-primary landing-pill-lg mt-8">
          Créer un compte <ArrowRight size={20} aria-hidden />
        </Link>
      </section>
    </SitePage>
  );
}
