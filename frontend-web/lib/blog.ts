/**
 * Articles du blog de Saturn. Chaque article est une liste de blocs simples
 * (paragraphe, intertitre, liste), pour écrire sans base de données.
 * Pour ajouter un article : l'ajouter en tête de POSTS.
 */

export type BlogBlock =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'ul'; items: string[] };

export type BlogPost = {
  slug: string;
  title: string;
  excerpt: string;
  date: string; // AAAA-MM-JJ
  dateLabel: string;
  readingMinutes: number;
  category: string;
  /** Couleurs de la vignette */
  tint: string;
  body: BlogBlock[];
};

export const POSTS: BlogPost[] = [
  {
    slug: 'saturn-fait-seul-pendant-mon-master',
    title: 'Saturn, une messagerie faite seul pendant mon master',
    excerpt: 'Pourquoi j’ai construit Saturn de bout en bout, le serveur, le site et l’application mobile, et ce que j’en ai appris.',
    date: '2027-01-01',
    dateLabel: '1er janvier 2027',
    readingMinutes: 3,
    category: 'Le projet',
    tint: 'bg-[#2B2A27] text-[#F5D7B0]',
    body: [
      {
        type: 'p',
        text: 'Saturn est une messagerie en temps réel : messages privés, groupes, communautés avec salons textuels et vocaux, appels audio et vidéo. Je l’ai conçue et développée seul, pendant mon master, de la base de données jusqu’à l’application mobile.',
      },
      { type: 'h2', text: 'Pourquoi une messagerie ?' },
      {
        type: 'p',
        text: 'Une messagerie a l’air simple, mais elle touche à presque tout : le temps réel, l’authentification, les fichiers, les notifications, la voix et la vidéo, et une interface qui doit rester agréable sur un grand écran comme sur un téléphone. C’est le projet idéal pour apprendre à faire tenir toutes ces pièces ensemble.',
      },
      { type: 'h2', text: 'Ce que fait Saturn aujourd’hui' },
      {
        type: 'ul',
        items: [
          'Discussions privées et de groupe, avec accusés de lecture, réactions, réponses et messages épinglés',
          'Communautés avec catégories, salons textuels et vocaux, rôles et liens d’invitation',
          'Appels audio et vidéo, sur le site et sur le mobile',
          'Thèmes clairs et sombres, fonds de discussion et couleurs au choix',
          'Une application mobile iOS et Android qui partage le même serveur que le site',
        ],
      },
      { type: 'h2', text: 'Le code est ouvert' },
      {
        type: 'p',
        text: 'Tout le code de Saturn est sur GitHub. N’hésite pas à y jeter un œil, à ouvrir une issue ou à me dire ce que tu en penses : chaque retour m’aide à améliorer l’application.',
      },
    ],
  },
  {
    slug: 'sous-le-capot-de-saturn',
    title: 'Sous le capot de Saturn',
    excerpt: 'NestJS, Next.js, Expo, Socket.IO, WebRTC : un tour rapide des technologies qui font tourner Saturn.',
    date: '2027-01-01',
    dateLabel: '1er janvier 2027',
    readingMinutes: 4,
    category: 'Technique',
    tint: 'bg-[#F3E6D6] text-[#8A4F17]',
    body: [
      {
        type: 'p',
        text: 'Saturn est découpé en trois parties qui partagent un seul serveur : l’API, le site web et l’application mobile. Voici comment elles fonctionnent ensemble.',
      },
      { type: 'h2', text: 'Le serveur' },
      {
        type: 'p',
        text: 'L’API est écrite avec NestJS 11. Les données vivent dans PostgreSQL 16, manipulées avec Prisma 7, et Redis sert de relais entre les instances. L’authentification par session passe par better-auth, avec des routes protégées par défaut et une limitation des requêtes.',
      },
      { type: 'h2', text: 'Le temps réel' },
      {
        type: 'p',
        text: 'Les messages, les accusés de lecture, l’indicateur « en train d’écrire » et la présence passent par Socket.IO. Les appels audio et vidéo utilisent WebRTC, et les salons vocaux des communautés s’appuient sur LiveKit.',
      },
      { type: 'h2', text: 'Le site et l’application mobile' },
      {
        type: 'ul',
        items: [
          'Site : Next.js 16, React 19, Zustand et Tailwind CSS 4 avec daisyUI',
          'Mobile : Expo SDK 58 et expo-router, pour iOS et Android',
          'Les deux parlent au même serveur : un message envoyé d’un côté arrive instantanément de l’autre',
        ],
      },
      { type: 'h2', text: 'La mise en ligne' },
      {
        type: 'p',
        text: 'Tout se lance avec Docker Compose, derrière Nginx. À chaque modification, GitHub Actions vérifie le serveur, le site et l’application mobile : lint, types, tests et migrations de la base.',
      },
    ],
  },
];

export const findPost = (slug: string) => POSTS.find((p) => p.slug === slug);
