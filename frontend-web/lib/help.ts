/**
 * Contenu du centre d'aide (/aide). Les réponses décrivent ce que Saturn fait
 * vraiment aujourd'hui : à relire quand une fonction change. La FAQ de l'appli
 * mobile (frontend-mobile/app/settings/faq.tsx) dit la même chose en plus court.
 */

export type HelpTopicId = 'demarrer' | 'discussions' | 'amis' | 'communautes' | 'appels' | 'notifications' | 'personnaliser' | 'securite';

/** Nom d'une icône de la barre latérale (voir components/help/HelpIcon.tsx). */
export type HelpIconName = 'flag' | 'message' | 'users' | 'planet' | 'phone' | 'bell' | 'palette' | 'shield';

export interface HelpTopic {
  id: HelpTopicId;
  title: string;
  icon: HelpIconName;
  /** Émoji Fluent 3D affiché en grand sur la carte de la rubrique */
  emoji: string;
  description: string;
}

export interface HelpArticle {
  slug: string;
  topic: HelpTopicId;
  title: string;
  /** Une phrase, sous le titre et dans les résultats de recherche */
  summary: string;
  /** Étapes sur le site. Avec `mobile`, la page affiche deux onglets. */
  web: string[];
  /** Étapes dans l'appli mobile, quand elles diffèrent */
  mobile?: string[];
  /** Petite bulle « Bon à savoir » */
  tip?: string;
  /** Bouton vers l'écran qui fait ce que l'article décrit */
  action?: { label: string; href: string };
}

export const HELP_TOPICS: HelpTopic[] = [
  { id: 'demarrer', title: 'Premiers pas', icon: 'flag', emoji: '🚀', description: 'Crée ton compte et découvre Saturn en quelques minutes.' },
  { id: 'discussions', title: 'Discussions', icon: 'message', emoji: '💬', description: 'Messages, groupes, photos, vocaux et messages chuchotés.' },
  { id: 'amis', title: 'Amis', icon: 'users', emoji: '🤝', description: 'Ajoute, retrouve ou bloque les personnes avec qui tu parles.' },
  { id: 'communautes', title: 'Communautés', icon: 'planet', emoji: '🪐', description: 'Des espaces avec des salons textuels et vocaux, sur invitation.' },
  { id: 'appels', title: 'Appels vocaux et vidéo', icon: 'phone', emoji: '📞', description: 'Appelle un ami en audio ou en vidéo, gratuitement.' },
  { id: 'notifications', title: 'Notifications', icon: 'bell', emoji: '🔔', description: 'Choisis ce qui te prévient, sur le site et sur ton téléphone.' },
  { id: 'personnaliser', title: 'Personnaliser Saturn', icon: 'palette', emoji: '🎨', description: 'Thèmes, couleurs, fonds de discussion et photo de profil.' },
  { id: 'securite', title: 'Compte et sécurité', icon: 'shield', emoji: '🔐', description: 'Mot de passe, appareils connectés et données personnelles.' },
];

/** Rubriques mises en avant sur la page d'accueil de l'aide */
export const POPULAR_TOPICS: HelpTopicId[] = ['demarrer', 'discussions', 'communautes', 'appels', 'personnaliser', 'securite'];

export const HELP_ARTICLES: HelpArticle[] = [
  // ── Premiers pas ──
  {
    slug: 'creer-un-compte',
    topic: 'demarrer',
    title: 'Comment créer un compte Saturn',
    summary: 'Un compte suffit pour utiliser Saturn sur le site et dans l’appli mobile.',
    web: [
      'Sur la page d’accueil, clique sur « Créer un compte ».',
      'Indique ton prénom, ton nom, ton pseudo et ton adresse e-mail, puis choisis un mot de passe.',
      'Ajoute une photo si tu veux : tu pourras la changer plus tard depuis ton profil.',
      'Valide : tu arrives directement sur tes discussions.',
    ],
    tip: 'Tu veux juste jeter un œil ? Le bouton de démonstration de la page de connexion ouvre un compte d’essai.',
    action: { label: 'Créer un compte', href: '/signup' },
  },
  {
    slug: 'appli-mobile',
    topic: 'demarrer',
    title: 'Utiliser Saturn sur ton téléphone',
    summary: 'Le même compte fonctionne sur le site et dans l’appli mobile, tes discussions suivent.',
    web: [
      'Ouvre Saturn dans le navigateur de ton téléphone : le site s’adapte aux petits écrans.',
      'Ou installe l’appli mobile, décrite dans le dossier frontend-mobile du projet.',
      'Connecte-toi avec la même adresse e-mail et le même mot de passe que sur ordinateur.',
    ],
    tip: 'Les appels depuis l’appli demandent la version installée : ils ne marchent pas dans Expo Go.',
  },
  // ── Discussions ──
  {
    slug: 'creer-un-groupe',
    topic: 'discussions',
    title: 'Comment créer un groupe',
    summary: 'Réunis plusieurs amis dans une même discussion.',
    web: [
      'Ouvre ton profil, puis « Nouveau groupe ».',
      'Choisis les amis à ajouter.',
      'Donne un nom au groupe, puis valide.',
    ],
    mobile: [
      'Dans l’onglet Discussions, touche le bouton à côté de la recherche.',
      'Choisis tes amis.',
      'Donne un nom au groupe, puis valide.',
    ],
    tip: 'Seuls tes amis peuvent être ajoutés à un groupe : ajoute-les d’abord dans l’onglet Amis.',
    action: { label: 'Nouveau groupe', href: '/profile' },
  },
  {
    slug: 'modifier-supprimer-message',
    topic: 'discussions',
    title: 'Modifier ou supprimer un message',
    summary: 'Corrige une faute ou retire un message envoyé par erreur.',
    web: [
      'Passe la souris sur un de tes messages.',
      'Clique sur le crayon pour le modifier, ou sur la corbeille pour le supprimer.',
      'Pour supprimer, choisis « Supprimer pour moi » ou « Supprimer pour tout le monde ».',
    ],
    mobile: [
      'Appuie longuement sur un de tes messages.',
      'Choisis Répondre, Copier, Modifier ou Supprimer.',
    ],
    tip: 'La suppression pour tout le monde est possible pendant 24 heures après l’envoi.',
  },
  {
    slug: 'envoyer-photo-document-vocal',
    topic: 'discussions',
    title: 'Envoyer une photo, un document ou un vocal',
    summary: 'Partage tes photos, tes fichiers et ta voix dans n’importe quelle discussion.',
    web: [
      'Dans une discussion, clique sur le trombone à gauche de la zone de saisie.',
      'Choisis « Photos » pour tes images et vidéos, ou « Document » pour un PDF, un texte ou un audio.',
      'Pour un message vocal, clique sur le micro, parle, puis clique sur « Envoyer ».',
    ],
    action: { label: 'Ouvrir mes discussions', href: '/chat' },
  },
  {
    slug: 'message-chuchote',
    topic: 'discussions',
    title: 'Qu’est-ce qu’un message chuchoté ?',
    summary: 'Dans un groupe, un message chuchoté n’est visible que par les membres que tu choisis.',
    web: [
      'Dans un groupe, clique sur l’icône « Message chuchoté » de la zone de saisie.',
      'Choisis les membres qui pourront le lire.',
      'Écris ton message et envoie-le : il porte la mention « chuchoté ».',
    ],
    tip: 'Les autres membres du groupe ne voient pas le message, pas même sa présence.',
  },
  // ── Amis ──
  {
    slug: 'ajouter-un-ami',
    topic: 'amis',
    title: 'Comment ajouter un ami',
    summary: 'Envoie une demande d’ami avec un pseudo, un lien ou un code QR.',
    web: [
      'Ouvre l’onglet Amis, puis « Ajouter un ami ».',
      'Cherche la personne par son pseudo, puis clique sur « Ajouter ».',
      'Elle reçoit une demande à accepter dans son onglet Demandes.',
    ],
    mobile: [
      'Onglet Amis, puis Ajouter : tape son pseudo ou son adresse e-mail exacte.',
      'Ou scanne son code QR depuis Profil, puis Partager.',
      'La personne reçoit une demande à accepter.',
    ],
    action: { label: 'Ajouter un ami', href: '/friends' },
  },
  {
    slug: 'partager-mon-profil',
    topic: 'amis',
    title: 'Partager ton profil avec un lien ou un QR code',
    summary: 'Le moyen le plus simple pour qu’on t’ajoute sans chercher ton pseudo.',
    web: [
      'Ouvre ton profil, puis « Partager ».',
      'Montre ton code QR, copie ton lien ou envoie-le dans une discussion.',
      'La personne ouvre le lien et clique sur « Ajouter en ami ».',
    ],
    tip: 'Dans la rubrique « Liens » de ton profil, tu vois les liens créés et tu peux les retirer.',
    action: { label: 'Partager mon profil', href: '/profile' },
  },
  {
    slug: 'bloquer-quelqu-un',
    topic: 'amis',
    title: 'Retirer un ami ou bloquer quelqu’un',
    summary: 'Une personne bloquée ne peut plus t’écrire ni t’envoyer de demande d’ami.',
    web: [
      'Ouvre l’onglet Amis.',
      'Sur la ligne de la personne, clique sur « Retirer l’ami » ou sur « Bloquer ».',
      'Confirme ton choix.',
    ],
    action: { label: 'Mes amis', href: '/friends' },
  },
  // ── Communautés ──
  {
    slug: 'rejoindre-une-communaute',
    topic: 'communautes',
    title: 'Comment rejoindre une communauté',
    summary: 'Il te faut un lien ou un code d’invitation envoyé par un membre.',
    web: [
      'Ouvre l’onglet Communautés, puis « Rejoindre ».',
      'Colle le lien ou le code d’invitation qu’on t’a envoyé.',
      'Vérifie l’aperçu de la communauté, puis confirme.',
    ],
    tip: 'Tu as reçu un lien ? Clique simplement dessus : Saturn t’ouvre l’invitation, après connexion si besoin.',
    action: { label: 'Mes communautés', href: '/communities' },
  },
  {
    slug: 'creer-une-communaute',
    topic: 'communautes',
    title: 'Créer ta propre communauté',
    summary: 'Crée un espace avec ses salons, puis invite du monde avec un lien.',
    web: [
      'Ouvre l’onglet Communautés, puis « Créer ».',
      'Donne-lui un nom.',
      'Ajoute des salons textuels ou vocaux, puis invite des personnes avec un lien.',
    ],
    action: { label: 'Créer une communauté', href: '/communities' },
  },
  // ── Appels ──
  {
    slug: 'passer-un-appel',
    topic: 'appels',
    title: 'Comment passer un appel vocal ou vidéo',
    summary: 'Appelle un ami directement depuis ta discussion avec lui.',
    web: [
      'Ouvre la discussion avec ton ami.',
      'Clique sur le téléphone pour un appel audio, ou sur la caméra pour un appel vidéo.',
      'Autorise le micro et la caméra si ton navigateur te le demande.',
    ],
    mobile: [
      'Ouvre la discussion avec ton ami.',
      'Touche le téléphone ou la caméra en haut de l’écran.',
      'Il faut l’appli Saturn installée : les appels ne marchent pas dans Expo Go.',
    ],
    action: { label: 'Journal d’appels', href: '/calls' },
  },
  {
    slug: 'salons-vocaux',
    topic: 'appels',
    title: 'Parler dans un salon vocal',
    summary: 'Les salons vocaux des communautés réunissent plusieurs personnes en audio.',
    web: [
      'Ouvre une communauté, puis un salon marqué d’un haut-parleur.',
      'Rejoins le salon : les autres membres t’entendent aussitôt.',
      'Coupe ton micro, coupe le son ou quitte le salon avec les boutons du bas.',
    ],
    tip: 'Pour l’instant, les salons vocaux se rejoignent depuis le site.',
  },
  // ── Notifications ──
  {
    slug: 'activer-les-notifications',
    topic: 'notifications',
    title: 'Activer les notifications',
    summary: 'Sois prévenu des nouveaux messages, même quand l’onglet Saturn est en arrière-plan.',
    web: [
      'Ouvre ton profil, puis « Notifications ».',
      'Active les notifications de ce navigateur.',
      'Accepte la demande d’autorisation de ton navigateur.',
    ],
    mobile: [
      'Ouvre Paramètres, puis Notifications.',
      'L’appli ne t’envoie pas encore de notification quand elle est fermée.',
      'Quand elle est ouverte, messages et demandes d’amis arrivent en direct.',
    ],
    action: { label: 'Régler les notifications', href: '/profile' },
  },
  {
    slug: 'pas-de-notification',
    topic: 'notifications',
    title: 'Je ne reçois pas de notification',
    summary: 'Quelques vérifications rapides règlent presque tous les cas.',
    web: [
      'Vérifie que les notifications sont activées dans ton profil.',
      'Vérifie que ton navigateur a le droit d’afficher des notifications pour Saturn.',
      'Vérifie que le mode « Ne pas déranger » de ton ordinateur est coupé.',
    ],
  },
  // ── Personnaliser ──
  {
    slug: 'changer-de-theme',
    topic: 'personnaliser',
    title: 'Changer de thème et de couleur',
    summary: 'Passe en mode sombre ou choisis la couleur d’accent qui te plaît.',
    web: [
      'Ouvre ton profil, puis « Apparence ».',
      'Choisis un thème : Amber, Light, Dark, Midnight, Solarized ou Forest.',
      'Choisis ensuite ta couleur d’accent : le changement est immédiat.',
    ],
    action: { label: 'Ouvrir l’apparence', href: '/profile' },
  },
  {
    slug: 'fond-de-discussion',
    topic: 'personnaliser',
    title: 'Changer le fond ou la couleur d’une discussion',
    summary: 'Chaque discussion peut avoir son propre fond et sa propre couleur.',
    web: [
      'Ouvre la discussion, puis clique sur son nom en haut pour afficher les infos.',
      'Choisis une couleur et un fond dans « Couleur de la conversation » et « Fond de cette conversation ».',
      'Tu peux aussi donner un surnom à ton contact : lui seul ne le voit pas.',
    ],
  },
  {
    slug: 'changer-photo-pseudo',
    topic: 'personnaliser',
    title: 'Changer ta photo ou ton pseudo',
    summary: 'Mets à jour ce que tes amis voient de toi.',
    web: [
      'Ouvre ton profil.',
      'Clique sur l’appareil photo pour changer ta photo, ou choisis un avatar dessiné.',
      'Clique sur « Modifier » pour changer ton pseudo ou ta bio, puis enregistre.',
    ],
    mobile: [
      'Onglet Profil, puis Modifier.',
      'Touche ta photo pour la changer, modifie ton pseudo ou ta bio.',
      'Touche Enregistrer.',
    ],
    action: { label: 'Modifier le profil', href: '/profile' },
  },
  // ── Sécurité ──
  {
    slug: 'mot-de-passe-oublie',
    topic: 'securite',
    title: 'J’ai oublié mon mot de passe',
    summary: 'Reçois un lien par e-mail pour en choisir un nouveau.',
    web: [
      'Sur la page de connexion, clique sur « Mot de passe oublié ».',
      'Indique l’adresse e-mail de ton compte.',
      'Ouvre le lien reçu par e-mail et choisis un nouveau mot de passe.',
    ],
    tip: 'Pas d’e-mail au bout de quelques minutes ? Regarde dans tes courriers indésirables.',
    action: { label: 'Réinitialiser mon mot de passe', href: '/forgot-password' },
  },
  {
    slug: 'appareils-connectes',
    topic: 'securite',
    title: 'Déconnecter un autre appareil',
    summary: 'Vois où ton compte est ouvert et ferme une session que tu ne reconnais pas.',
    web: [
      'Ouvre ton profil, puis « Appareils connectés ».',
      'Repère l’appareil que tu ne reconnais pas.',
      'Clique sur « Déconnecter » à côté de lui, ou sur « Déconnecter tous les autres appareils ».',
    ],
    mobile: [
      'Ouvre Paramètres, puis Appareils connectés.',
      'Touche la session que tu ne reconnais pas pour la fermer.',
    ],
    tip: 'Une session inconnue ? Change aussi ton mot de passe, par précaution.',
    action: { label: 'Appareils connectés', href: '/profile' },
  },
  {
    slug: 'mes-donnees',
    topic: 'securite',
    title: 'Quelles données Saturn garde-t-il ?',
    summary: 'Saturn n’utilise ni publicité, ni mesure d’audience, ni traceur tiers.',
    web: [
      'Saturn garde ce qu’il faut pour faire marcher le service : ton compte, tes amis et tes messages.',
      'Quelques réglages, comme le thème, restent seulement dans ton navigateur.',
      'Le détail est dans la politique de confidentialité et la politique de cookies.',
    ],
    action: { label: 'Politique de confidentialité', href: '/legal/confidentialite' },
  },
];

/** Articles mis en avant sur la page d'accueil de l'aide */
export const POPULAR_ARTICLES = [
  'ajouter-un-ami',
  'passer-un-appel',
  'rejoindre-une-communaute',
  'mot-de-passe-oublie',
  'modifier-supprimer-message',
  'appareils-connectes',
  'changer-de-theme',
];

export function topicOf(id: HelpTopicId): HelpTopic {
  return HELP_TOPICS.find((t) => t.id === id)!;
}

export function articlesOf(id: HelpTopicId): HelpArticle[] {
  return HELP_ARTICLES.filter((a) => a.topic === id);
}

export function findArticle(slug: string): HelpArticle | undefined {
  return HELP_ARTICLES.find((a) => a.slug === slug);
}

/** Compare sans accents ni majuscules : « reseau » trouve « réseau ». */
export function normalize(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Articles dont le titre, le résumé ou les étapes contiennent tous les mots cherchés. */
export function searchArticles(query: string): HelpArticle[] {
  const words = normalize(query).split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  return HELP_ARTICLES.map((a) => {
    const title = normalize(a.title);
    const body = normalize([a.summary, topicOf(a.topic).title, ...a.web, ...(a.mobile ?? []), a.tip ?? ''].join(' '));
    if (!words.every((w) => title.includes(w) || body.includes(w))) return null;
    return { a, score: words.filter((w) => title.includes(w)).length };
  })
    .filter((x): x is { a: HelpArticle; score: number } => x !== null)
    .sort((x, y) => y.score - x.score)
    .map((x) => x.a);
}
