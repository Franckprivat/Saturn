/**
 * Articles du blog de Saturn. Chaque article est une liste de blocs simples
 * (paragraphe, intertitre, liste), pour écrire sans base de données.
 * Pour ajouter un article : l'ajouter en tête de POSTS.
 *
 * Dans un paragraphe ou un élément de liste, « [texte](/chemin) » devient un
 * lien cliquable (lien interne, ou externe s'il commence par https://).
 */

export type BlogBlock =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'ul'; items: string[] };

export type BlogPost = {
  slug: string;
  title: string;
  /** Titre court pour l'onglet et les moteurs de recherche (60 caractères environ) */
  seoTitle: string;
  excerpt: string;
  date: string; // AAAA-MM-JJ
  dateLabel: string;
  readingMinutes: number;
  category: 'Vision' | 'Produit' | 'Guide' | 'Technologie';
  /** Image de couverture : capture de l'application (public/landing) */
  cover: 'conversation' | 'groupe' | 'communaute';
  coverAlt: string;
  /** Mots-clés principaux de l'article */
  keywords: string[];
  body: BlogBlock[];
  /** Questions fréquentes en fin d'article (aussi balisées pour les moteurs) */
  faq?: { q: string; a: string }[];
};

export const POSTS: BlogPost[] = [
  {
    slug: 'saturn-toutes-vos-conversations-dans-une-seule-application',
    title: 'Toutes vos conversations, enfin réunies',
    seoTitle: 'Saturn : messagerie, groupes et communautés réunis',
    excerpt:
      'Amis, équipes, associations, communautés : aujourd’hui, chaque cercle a son application. Saturn les réunit dans un seul espace, sur le web et sur mobile.',
    date: '2027-01-02',
    dateLabel: '2 janvier 2027',
    readingMinutes: 6,
    category: 'Vision',
    cover: 'conversation',
    coverAlt: 'Conversation privée dans l’application Saturn',
    keywords: ['messagerie tout-en-un', 'application de messagerie', 'communauté en ligne', 'appels vidéo'],
    body: [
      {
        type: 'p',
        text: 'Une soirée ordinaire ressemble souvent à ceci : un message de la famille dans une application, une réunion d’équipe dans une deuxième, le groupe du club de sport dans une troisième, et la communauté de passionnés dans une quatrième. Chaque outil fait bien une chose. Ensemble, ils dispersent nos conversations, nos fichiers et notre attention.',
      },
      {
        type: 'p',
        text: 'Saturn part d’une idée simple : une seule application doit suffire pour parler à ses proches, s’organiser en groupe et faire vivre une communauté.',
      },
      { type: 'h2', text: 'Le problème : une conversation par application' },
      {
        type: 'p',
        text: 'Les messageries grand public sont parfaites pour les échanges à deux ou en petit groupe, mais deviennent illisibles dès qu’un groupe grandit : tout se mélange dans un seul fil. Les plateformes communautaires, à l’inverse, savent ranger des centaines de membres dans des salons, mais elles sont trop lourdes pour écrire à sa sœur ou à un collègue.',
      },
      {
        type: 'p',
        text: 'Résultat : on jongle. On installe une application de plus pour chaque cercle, on recrée son profil, on cherche où a été envoyée la photo d’hier. Les associations, les clubs, les promotions d’étudiants et les petites équipes sont les premiers à en souffrir : leurs membres n’utilisent pas tous les mêmes outils.',
      },
      { type: 'h2', text: 'Un seul espace, trois niveaux d’échange' },
      {
        type: 'p',
        text: 'Saturn organise la vie en ligne comme elle se passe réellement, du plus intime au plus collectif :',
      },
      {
        type: 'ul',
        items: [
          '**Les discussions privées**, pour les échanges du quotidien, avec accusés de lecture, réactions et messages vocaux. [Voir les discussions](/fonctionnalites#discussions)',
          '**Les groupes**, pour la famille, un projet ou le week-end, avec messages épinglés et médias partagés. [Voir les groupes](/fonctionnalites#groupes)',
          '**Les communautés**, pour les grands collectifs : salons textuels et vocaux rangés par catégorie, rôles et modération. [Voir les communautés](/fonctionnalites#communautes)',
        ],
      },
      {
        type: 'p',
        text: 'Les trois partagent le même compte, le même carnet d’amis et la même boîte de réception. Et quand écrire ne suffit plus, un appel audio ou vidéo se lance depuis n’importe quelle discussion, sans rien installer. [Découvrir les appels](/fonctionnalites#appels)',
      },
      { type: 'h2', text: 'Pour qui ?' },
      {
        type: 'ul',
        items: [
          '**Les associations et les clubs**, qui veulent un salon par activité plutôt qu’un groupe où tout se perd. [Lire notre guide](/blog/organiser-une-association-avec-saturn)',
          '**Les équipes et les projets**, qui passent de la discussion à l’appel vidéo sans changer d’outil.',
          '**Les promotions et les écoles**, qui ont besoin d’un espace commun et de rôles pour l’animer.',
          '**Les cercles de proches**, qui veulent simplement une messagerie agréable, sur ordinateur comme sur téléphone.',
        ],
      },
      { type: 'h2', text: 'Comment Saturn est construit' },
      {
        type: 'p',
        text: 'Saturn fonctionne dans le navigateur et sur une application mobile iOS et Android, reliées au même serveur : un message envoyé depuis un ordinateur arrive instantanément sur le téléphone. Le temps réel repose sur des technologies éprouvées (WebSocket, WebRTC), et chaque modification du code passe par des tests automatiques avant d’être mise en ligne. [Lire l’article technique](/blog/architecture-temps-reel-de-saturn)',
      },
      {
        type: 'p',
        text: 'La confidentialité fait partie du produit dès le départ : aucune publicité, aucun traceur tiers, et des réglages clairs pour choisir qui peut vous écrire ou voir votre activité. [Lire la politique de confidentialité](/legal/confidentialite)',
      },
      { type: 'h2', text: 'Le but : devenir l’espace de référence des collectifs' },
      {
        type: 'p',
        text: 'Notre ambition est que chaque association, club ou équipe puisse ouvrir son espace Saturn en quelques minutes, y inviter ses membres par un simple lien, et ne plus jamais se demander sur quelle application a été envoyé un message. L’usage personnel reste accessible à tous ; les fonctions avancées destinées aux organisations (gestion fine des membres, personnalisation de l’espace, outils d’animation) constituent la suite naturelle du produit.',
      },
      {
        type: 'p',
        text: 'Saturn est déjà utilisable aujourd’hui, sur le web et sur mobile. Le plus simple pour se faire une idée reste de l’essayer. [Créer un compte](/signup) ou [parcourir les fonctionnalités](/fonctionnalites).',
      },
    ],
    faq: [
      {
        q: 'Qu’est-ce que Saturn ?',
        a: 'Saturn est une application de messagerie qui réunit discussions privées, groupes, communautés avec salons textuels et vocaux, et appels audio et vidéo, sur le web et sur mobile.',
      },
      {
        q: 'Saturn fonctionne-t-il sur téléphone ?',
        a: 'Oui. Saturn existe dans le navigateur et en application mobile pour iOS et Android. Les deux sont synchronisés en temps réel.',
      },
      {
        q: 'À qui s’adresse Saturn ?',
        a: 'Aux cercles de proches comme aux collectifs : associations, clubs, équipes, promotions d’étudiants et communautés de passionnés.',
      },
    ],
  },
  {
    slug: 'messagerie-et-communaute-dans-la-meme-application',
    title: 'Messagerie et communauté, sans compromis',
    seoTitle: 'Messagerie et communauté dans la même application',
    excerpt:
      'Une messagerie pour les proches, une plateforme pour les communautés : Saturn supprime ce choix et rassemble les deux usages dans une seule interface.',
    date: '2027-01-02',
    dateLabel: '2 janvier 2027',
    readingMinutes: 4,
    category: 'Produit',
    cover: 'communaute',
    coverAlt: 'Communauté « Dev & Café » avec ses salons dans Saturn',
    keywords: ['plateforme communautaire', 'salons vocaux', 'messagerie de groupe', 'alternative messagerie'],
    body: [
      {
        type: 'p',
        text: 'Pendant des années, la question s’est posée ainsi : pour discuter avec ses proches, on prend une messagerie ; pour animer une communauté, on prend une plateforme dédiée. Deux outils, deux comptes, deux habitudes. Saturn a été conçu pour que cette frontière disparaisse.',
      },
      { type: 'h2', text: 'Ce qu’une messagerie fait bien' },
      {
        type: 'ul',
        items: [
          'Écrire en un geste, à une personne ou à un petit groupe',
          'Savoir si le message est arrivé et s’il a été lu',
          'Envoyer une photo, un document ou un message vocal',
          'Appeler en audio ou en vidéo',
        ],
      },
      { type: 'h2', text: 'Ce qu’une plateforme communautaire fait bien' },
      {
        type: 'ul',
        items: [
          'Ranger les échanges par thème, dans des salons séparés',
          'Accueillir des dizaines ou des centaines de membres',
          'Donner des rôles et des droits : propriétaire, administrateurs, membres',
          'Modérer : exclure, bannir, gérer les invitations',
        ],
      },
      { type: 'h2', text: 'Saturn fait les deux, au même endroit' },
      {
        type: 'p',
        text: 'Dans Saturn, la barre de navigation donne accès aux discussions, aux appels, aux communautés et aux amis. On passe d’un message privé au salon vocal de son association sans changer d’application ni de compte. Les notifications, les demandes d’amis et les invitations arrivent dans un seul fil d’activité.',
      },
      {
        type: 'p',
        text: 'Une communauté Saturn se crée en quelques secondes : un nom, une image, puis des catégories et des salons textuels ou vocaux. Les membres rejoignent par un lien d’invitation, qui peut expirer ou être limité, ou par une demande d’adhésion validée par un administrateur. [Voir comment créer une communauté](/aide/creer-une-communaute)',
      },
      { type: 'h2', text: 'Une seule interface, sur tous les écrans' },
      {
        type: 'p',
        text: 'Sur ordinateur, Saturn s’ouvre dans le navigateur, sans installation. Sur téléphone, l’application mobile reprend exactement les mêmes espaces. Thème clair ou sombre, couleur d’accent, fond de discussion : les réglages suivent l’utilisateur d’un appareil à l’autre.',
      },
      {
        type: 'p',
        text: 'Pour voir la différence par vous-même : [découvrez toutes les fonctionnalités](/fonctionnalites) ou [créez votre compte](/signup).',
      },
    ],
    faq: [
      {
        q: 'Peut-on avoir des salons vocaux dans Saturn ?',
        a: 'Oui. Chaque communauté peut contenir des salons textuels et des salons vocaux, rangés par catégorie.',
      },
      {
        q: 'Comment inviter des membres dans une communauté Saturn ?',
        a: 'Avec un lien d’invitation, qui peut expirer ou être limité en nombre d’utilisations, ou en acceptant des demandes d’adhésion.',
      },
    ],
  },
  {
    slug: 'organiser-une-association-avec-saturn',
    title: 'Organisez votre association en 5 étapes',
    seoTitle: 'Organiser une association ou un club avec Saturn',
    excerpt:
      'Un salon par activité, des rôles clairs, des appels pour les réunions : le guide pour installer votre association ou votre club sur Saturn.',
    date: '2027-01-02',
    dateLabel: '2 janvier 2027',
    readingMinutes: 5,
    category: 'Guide',
    cover: 'groupe',
    coverAlt: 'Groupe « Projet Saturn » réunissant quatre membres',
    keywords: ['application association', 'organiser un club', 'communication association', 'groupe de discussion'],
    body: [
      {
        type: 'p',
        text: 'Dans la plupart des associations, tout commence par un groupe de discussion. Puis le groupe grandit : les annonces se noient sous les conversations, les nouveaux membres ne retrouvent rien, et le bureau finit par ouvrir un deuxième, puis un troisième groupe. Voici comment structurer votre collectif dans Saturn, en cinq étapes.',
      },
      { type: 'h2', text: '1. Créez l’espace de votre collectif' },
      {
        type: 'p',
        text: 'Depuis l’onglet Communautés, créez une communauté au nom de votre association ou de votre club, avec son logo. C’est la maison commune de tous vos membres. [Guide : créer une communauté](/aide/creer-une-communaute)',
      },
      { type: 'h2', text: '2. Rangez les échanges par thème' },
      {
        type: 'p',
        text: 'Créez des catégories, puis des salons à l’intérieur. Par exemple :',
      },
      {
        type: 'ul',
        items: [
          '**Infos** : un salon « annonces » où seul le bureau publie, et un salon « questions »',
          '**Activités** : un salon par section, équipe ou atelier',
          '**Vie du club** : un salon « discussions libres » et un salon vocal pour se retrouver',
        ],
      },
      { type: 'h2', text: '3. Donnez des rôles' },
      {
        type: 'p',
        text: 'Le propriétaire peut nommer des administrateurs pour l’aider à animer l’espace : gérer les salons, accepter les demandes d’adhésion, modérer les échanges. Chacun sait qui fait quoi.',
      },
      { type: 'h2', text: '4. Invitez vos membres' },
      {
        type: 'p',
        text: 'Partagez un lien d’invitation par e-mail, sur vos réseaux ou en QR code lors d’un événement. Vous pouvez le faire expirer après une date ou un nombre d’utilisations, ou demander que chaque arrivée soit validée. [Guide : rejoindre une communauté](/aide/rejoindre-une-communaute)',
      },
      { type: 'h2', text: '5. Réunissez-vous sans quitter l’application' },
      {
        type: 'p',
        text: 'Pour une réunion de bureau, lancez un appel vidéo depuis un groupe ; pour une permanence, ouvrez un salon vocal où chacun passe quand il veut. Tout reste au même endroit que vos messages. [Guide : passer un appel](/aide/passer-un-appel)',
      },
      { type: 'h2', text: 'Et ensuite ?' },
      {
        type: 'p',
        text: 'Une fois l’espace en place, les membres retrouvent tout au même endroit, sur ordinateur comme sur téléphone. [Créer l’espace de votre association](/signup)',
      },
    ],
    faq: [
      {
        q: 'Saturn est-il adapté à une association ?',
        a: 'Oui. Les communautés Saturn permettent de ranger les échanges dans des salons par thème, de donner des rôles au bureau et d’inviter les membres par un lien.',
      },
      {
        q: 'Peut-on faire une réunion en visio dans Saturn ?',
        a: 'Oui, avec un appel vidéo lancé depuis un groupe, ou dans un salon vocal de la communauté.',
      },
    ],
  },
  {
    slug: 'architecture-temps-reel-de-saturn',
    title: 'Une architecture pensée pour le temps réel',
    seoTitle: 'L’architecture temps réel de Saturn',
    excerpt:
      'Messages instantanés, présence, appels vidéo, synchronisation web et mobile : les choix techniques qui rendent Saturn rapide et fiable.',
    date: '2027-01-02',
    dateLabel: '2 janvier 2027',
    readingMinutes: 4,
    category: 'Technologie',
    cover: 'communaute',
    coverAlt: 'Saturn ouvert dans le navigateur sur ordinateur',
    keywords: ['messagerie temps réel', 'WebSocket', 'WebRTC', 'architecture application'],
    body: [
      {
        type: 'p',
        text: 'Une messagerie se juge à une seconde près : un message doit arriver aussitôt envoyé, la présence doit être juste, un appel doit se lancer sans attendre. Voici les choix qui rendent cela possible dans Saturn.',
      },
      { type: 'h2', text: 'Un seul serveur pour le web et le mobile' },
      {
        type: 'p',
        text: 'Le site et l’application mobile parlent à la même API. Un message envoyé depuis un ordinateur apparaît instantanément sur le téléphone, et inversement. L’API est écrite avec NestJS ; les données sont stockées dans PostgreSQL et manipulées avec Prisma ; Redis relaie les événements entre plusieurs instances du serveur pour tenir la charge.',
      },
      { type: 'h2', text: 'Le temps réel' },
      {
        type: 'p',
        text: 'Messages, accusés de lecture, indicateur « en train d’écrire » et présence passent par une connexion WebSocket permanente (Socket.IO). Les appels audio et vidéo utilisent WebRTC, directement entre les participants ; les salons vocaux des communautés s’appuient sur LiveKit pour réunir plusieurs personnes.',
      },
      { type: 'h2', text: 'Le web et le mobile' },
      {
        type: 'ul',
        items: [
          '**Web** : Next.js et React, pour un site rapide qui s’ouvre sans installation',
          '**Mobile** : Expo et React Native, pour une application iOS et Android',
          '**Design** : un même système de couleurs, de thèmes et de composants sur les deux',
        ],
      },
      { type: 'h2', text: 'Sécurité et qualité' },
      {
        type: 'p',
        text: 'Les sessions sont gérées côté serveur, les routes sont protégées par défaut et le nombre de requêtes est limité pour bloquer les abus. À chaque modification, une intégration continue vérifie le serveur, le site et l’application mobile : analyse du code, types, tests et migrations de la base de données.',
      },
      {
        type: 'p',
        text: 'Le code source est ouvert et consultable sur [GitHub](https://github.com/Franckprivat/Saturn). Pour voir le résultat côté utilisateur : [les fonctionnalités](/fonctionnalites).',
      },
    ],
  },
];

/** Anciennes adresses d'articles, redirigées vers les nouvelles (next.config.ts) */
export const OLD_POST_SLUGS: Record<string, string> = {
  'saturn-fait-seul-pendant-mon-master': 'saturn-toutes-vos-conversations-dans-une-seule-application',
  'sous-le-capot-de-saturn': 'architecture-temps-reel-de-saturn',
};

export const findPost = (slug: string) => POSTS.find((p) => p.slug === slug);
