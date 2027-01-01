import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import {
  Bell,
  EyeOff,
  HelpCircle,
  KeyRound,
  LayoutTemplate,
  Mic,
  Moon,
  Phone,
  QrCode,
  Smile,
  UserRound,
  Users,
} from 'lucide-react';
import { SitePage, PageHero } from '@/components/landing/SitePage';
import { GITHUB_URL } from '@/components/SiteFooter';

export const metadata: Metadata = {
  title: 'Nouveautés · Saturn',
  description: 'Les dernières nouveautés de Saturn, sur le site et l’application mobile.',
};

type Tag = 'Site' | 'Mobile' | 'Site et mobile';

type Update = { title: string; text: string; tag: Tag; icon: ReactNode };

// Les nouveautés, de la plus récente à la plus ancienne (d'après l'historique du projet)
const RELEASES: { date: string; label: string; updates: Update[] }[] = [
  {
    date: '2027-01-01',
    label: '1er janvier 2027',
    updates: [
      {
        title: 'Connexion par pseudo ou par email',
        text: 'Tu peux maintenant te connecter avec ton pseudo. Le mot de passe demande aussi une majuscule, un chiffre et un symbole.',
        tag: 'Site et mobile',
        icon: <KeyRound size={22} />,
      },
      {
        title: 'Un centre d’aide',
        text: 'Une recherche, des rubriques et des articles pour trouver une réponse sans attendre.',
        tag: 'Site',
        icon: <HelpCircle size={22} />,
      },
      {
        title: 'Une nouvelle page d’accueil',
        text: 'Plus claire, plus aérée, avec les pages Fonctionnalités, Nouveautés et Blog.',
        tag: 'Site',
        icon: <LayoutTemplate size={22} />,
      },
    ],
  },
  {
    date: '2026-12-31',
    label: '31 décembre 2026',
    updates: [
      {
        title: 'Le thème sombre arrive sur téléphone',
        text: 'Dark, Midnight ou Forest : l’application mobile reprend les thèmes du site, à choisir dans Apparence.',
        tag: 'Mobile',
        icon: <Moon size={22} />,
      },
      {
        title: 'Un écran Activité',
        text: 'Demandes d’amis, invitations dans une communauté et appels manqués, réunis au même endroit.',
        tag: 'Site et mobile',
        icon: <Bell size={22} />,
      },
      {
        title: 'Chuchotements sur mobile',
        text: 'Dans un groupe, envoie un message que seule une personne verra, maintenant aussi depuis ton téléphone.',
        tag: 'Mobile',
        icon: <EyeOff size={22} />,
      },
      {
        title: 'Partage du profil par QR code',
        text: 'Un QR code qui se renouvelle, un lien et une image à partager pour qu’on t’ajoute en ami.',
        tag: 'Site et mobile',
        icon: <QrCode size={22} />,
      },
      {
        title: 'Appels audio et vidéo sur mobile',
        text: 'Appelle depuis ton téléphone, avec un onglet Appels et le journal de tes appels.',
        tag: 'Mobile',
        icon: <Phone size={22} />,
      },
      {
        title: 'Messages vocaux sur mobile',
        text: 'Enregistre, envoie et écoute des messages vocaux, comme sur le site.',
        tag: 'Mobile',
        icon: <Mic size={22} />,
      },
      {
        title: 'Communautés revues',
        text: 'Liens d’invitation gérables, demandes d’adhésion et nouveaux écrans sur le site et le mobile.',
        tag: 'Site et mobile',
        icon: <Users size={22} />,
      },
      {
        title: 'Un profil complet sur mobile',
        text: 'Avatar généré, liens, compte, apparence et mot de passe, au même endroit.',
        tag: 'Mobile',
        icon: <UserRound size={22} />,
      },
      {
        title: 'Des émojis plus jolis',
        text: 'Les émojis Fluent, en couleur, sur le site et le mobile.',
        tag: 'Site et mobile',
        icon: <Smile size={22} />,
      },
    ],
  },
];

const TAG_STYLE: Record<Tag, string> = {
  Site: 'bg-[#F3E6D6] text-[#8A4F17]',
  Mobile: 'bg-[#E9E4F2] text-[#5B4A86]',
  'Site et mobile': 'bg-[#DDEBE3] text-[#2F6B4F]',
};

export default function UpdatesPage() {
  return (
    <SitePage>
      <PageHero
        eyebrow="Nouveautés"
        title="Quoi de neuf sur Saturn&nbsp;?"
        text="Les dernières fonctionnalités arrivées sur le site et l’application mobile, de la plus récente à la plus ancienne."
      />

      <div className="max-w-4xl mx-auto px-5 sm:px-8 pb-20 lg:pb-28">
        {RELEASES.map((r) => (
          <section key={r.date} aria-labelledby={`maj-${r.date}`} className="relative pl-8 sm:pl-10 pb-14 last:pb-0">
            {/* Ligne du temps */}
            <span className="absolute left-[7px] sm:left-[9px] top-2 bottom-0 w-0.5 bg-[rgba(60,52,40,0.12)]" aria-hidden />
            <span className="absolute left-0 top-1.5 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#C17629] ring-4 ring-[#F5F4EE]" aria-hidden />
            <h2 id={`maj-${r.date}`} className="font-display text-2xl sm:text-3xl font-semibold">
              <time dateTime={r.date}>{r.label}</time>
            </h2>
            <ul className="mt-6 grid gap-4">
              {r.updates.map((u) => (
                <li key={u.title} className="rounded-[1.5rem] bg-white border border-[rgba(60,52,40,0.10)] p-5 sm:p-6 flex gap-4 sm:gap-5">
                  <span className="w-12 h-12 shrink-0 rounded-2xl bg-[#F5F4EE] text-[#2B2A27] flex items-center justify-center" aria-hidden>
                    {u.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <h3 className="font-display text-lg font-semibold">{u.title}</h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${TAG_STYLE[u.tag]}`}>{u.tag}</span>
                    </div>
                    <p className="mt-2 text-[15px] text-[#6B655C] leading-relaxed">{u.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <p className="mt-14 text-[15px] text-[#6B655C]">
          Tout l’historique est sur{' '}
          <a href={`${GITHUB_URL}/commits/main`} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#C17629] hover:underline">
            GitHub
          </a>
          .
        </p>
      </div>
    </SitePage>
  );
}
