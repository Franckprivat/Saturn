import type { Metadata } from 'next';

/*
 * Titre et image d'aperçu de chaque page. Le titre s'affiche dans l'onglet du
 * navigateur ; l'image (app/…/opengraph-image.tsx, générée au build) apparaît
 * quand on partage le lien de la page (WhatsApp, Messenger, Slack, LinkedIn…).
 */
export type PageKey =
  | 'home' | 'login' | 'signup' | 'forgotPassword' | 'resetPassword'
  | 'chat' | 'friends' | 'communities' | 'community' | 'communityJoin' | 'groupJoin'
  | 'calls' | 'profile' | 'moderation' | 'sharedProfile'
  | 'features' | 'news' | 'blog' | 'help' | 'terms' | 'privacy' | 'cookies';

export type PageInfo = {
  /** Titre de l'onglet (sans « · Saturn ») */
  title: string;
  /** Grande ligne de l'image d'aperçu : deux lignes au plus */
  headline: string;
  description: string;
};

export const PAGES: Record<PageKey, PageInfo> = {
  home: { title: 'Messagerie, groupes, communautés et appels vidéo', headline: 'Vos conversations, enfin réunies', description: 'Saturn réunit discussions privées, groupes, communautés et appels audio et vidéo dans une seule application, sur le web et sur mobile.' },
  login: { title: 'Se connecter', headline: 'Content de vous revoir', description: 'Connectez-vous à Saturn pour retrouver vos discussions, vos groupes et vos communautés.' },
  signup: { title: 'Créer un compte', headline: 'Rejoignez Saturn', description: 'Créez votre compte Saturn en quelques secondes et invitez vos proches.' },
  forgotPassword: { title: 'Mot de passe oublié', headline: 'Mot de passe oublié ?', description: 'Recevez un lien par e-mail pour choisir un nouveau mot de passe.' },
  resetPassword: { title: 'Nouveau mot de passe', headline: 'Choisissez un nouveau mot de passe', description: 'Terminez la réinitialisation de votre mot de passe Saturn.' },
  chat: { title: 'Discussions', headline: 'Vos discussions', description: 'Écrivez à vos amis et à vos groupes, en temps réel.' },
  friends: { title: 'Amis', headline: 'Vos amis', description: 'Ajoutez des amis et retrouvez leurs demandes.' },
  communities: { title: 'Communautés', headline: 'Vos communautés', description: 'Des salons textuels et vocaux autour de ce qui vous rassemble.' },
  community: { title: 'Communauté', headline: 'Une communauté Saturn', description: 'Salons textuels et salons vocaux.' },
  communityJoin: { title: 'Rejoindre une communauté', headline: 'Vous êtes invité dans une communauté', description: 'Ouvrez le lien pour rejoindre la communauté sur Saturn.' },
  groupJoin: { title: 'Rejoindre un groupe', headline: 'Vous êtes invité dans un groupe', description: 'Ouvrez le lien pour rejoindre le groupe sur Saturn.' },
  calls: { title: 'Appels', headline: 'Vos appels', description: 'Appels audio et vidéo, et l’historique de vos appels.' },
  profile: { title: 'Profil', headline: 'Votre profil', description: 'Photo, thème, confidentialité et réglages du compte.' },
  moderation: { title: 'Modération', headline: 'Modération', description: 'Signalements et décisions de modération.' },
  sharedProfile: { title: 'Profil partagé', headline: 'Ajoutez-moi sur Saturn', description: 'Ouvrez le lien pour m’ajouter en ami sur Saturn.' },
  features: { title: 'Fonctionnalités : messagerie, communautés et appels', headline: 'Tout ce que Saturn sait faire', description: 'Messagerie en temps réel, groupes, communautés avec salons textuels et vocaux, appels audio et vidéo, thèmes : découvrez toutes les fonctionnalités de Saturn.' },
  news: { title: 'Nouveautés', headline: 'Les nouveautés de Saturn', description: 'Les dernières nouveautés de Saturn, sur le web et sur l’application mobile.' },
  blog: { title: 'Blog : messagerie, communautés et organisation', headline: 'Mieux communiquer, ensemble', description: 'La vision de Saturn, ses nouveautés et des guides pour faire vivre vos groupes, vos associations et vos communautés.' },
  help: { title: 'Help Center', headline: 'Comment pouvons-nous vous aider ?', description: 'Réponses aux questions fréquentes sur Saturn : discussions, amis, communautés, appels et compte.' },
  terms: { title: 'Conditions d’utilisation', headline: 'Conditions d’utilisation', description: 'Les règles d’utilisation de Saturn.' },
  privacy: { title: 'Politique de confidentialité', headline: 'Politique de confidentialité', description: 'Quelles données Saturn conserve, pourquoi, et comment les supprimer.' },
  cookies: { title: 'Politique de cookies', headline: 'Politique de cookies', description: 'Les seuls cookies utilisés par Saturn, et à quoi ils servent.' },
};

/** Pages publiques : indexées, avec une adresse canonique. Les autres sont privées (noindex). */
const PUBLIC_PATHS: Partial<Record<PageKey, string>> = {
  home: '/', login: '/login', signup: '/signup', features: '/fonctionnalites', news: '/nouveautes',
  blog: '/blog', help: '/aide', terms: '/legal/conditions', privacy: '/legal/confidentialite', cookies: '/legal/cookies',
};

/** Métadonnées d'une page : titre d'onglet et description (l'image vient d'opengraph-image.tsx). */
export function pageMetadata(key: PageKey, extra: Metadata = {}): Metadata {
  const page = PAGES[key];
  const title = key === 'home' ? `Saturn · ${page.title}` : `${page.title} · Saturn`;
  const path = PUBLIC_PATHS[key];
  return {
    title,
    description: page.description,
    ...(path ? { alternates: { canonical: path } } : { robots: { index: false, follow: false } }),
    openGraph: { title, description: page.description, siteName: 'Saturn', locale: 'fr_FR', type: 'website' },
    twitter: { card: 'summary_large_image', title, description: page.description },
    ...extra,
  };
}
