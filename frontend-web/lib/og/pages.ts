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
  home: { title: 'Messagerie en temps réel', headline: 'Tes conversations, en un seul endroit', description: 'Discussions, groupes, communautés et appels : Saturn réunit tes proches sur ordinateur et sur téléphone.' },
  login: { title: 'Se connecter', headline: 'Content de te revoir', description: 'Connecte-toi à Saturn pour reprendre tes discussions.' },
  signup: { title: 'Créer un compte', headline: 'Rejoins Saturn, c’est gratuit', description: 'Crée ton compte Saturn en une minute et commence à discuter.' },
  forgotPassword: { title: 'Mot de passe oublié', headline: 'Mot de passe oublié ?', description: 'Reçois un lien par e-mail pour choisir un nouveau mot de passe.' },
  resetPassword: { title: 'Nouveau mot de passe', headline: 'Choisis un nouveau mot de passe', description: 'Termine la réinitialisation de ton mot de passe Saturn.' },
  chat: { title: 'Discussions', headline: 'Tes discussions', description: 'Écris à tes amis et à tes groupes, en temps réel.' },
  friends: { title: 'Amis', headline: 'Tes amis', description: 'Ajoute des amis et retrouve leurs demandes.' },
  communities: { title: 'Communautés', headline: 'Tes communautés', description: 'Des salons de discussion et des salons vocaux autour de ce que tu aimes.' },
  community: { title: 'Communauté', headline: 'Une communauté Saturn', description: 'Salons de discussion et salons vocaux.' },
  communityJoin: { title: 'Rejoindre une communauté', headline: 'Tu es invité dans une communauté', description: 'Ouvre le lien pour rejoindre la communauté sur Saturn.' },
  groupJoin: { title: 'Rejoindre un groupe', headline: 'Tu es invité dans un groupe', description: 'Ouvre le lien pour rejoindre le groupe sur Saturn.' },
  calls: { title: 'Appels', headline: 'Tes appels', description: 'Appels audio et vidéo, et l’historique de tes appels.' },
  profile: { title: 'Profil', headline: 'Ton profil', description: 'Photo, thème, confidentialité et réglages de ton compte.' },
  moderation: { title: 'Modération', headline: 'Modération', description: 'Signalements et décisions de modération.' },
  sharedProfile: { title: 'Profil partagé', headline: 'Ajoute-moi sur Saturn', description: 'Ouvre le lien pour m’ajouter en ami sur Saturn.' },
  features: { title: 'Fonctionnalités', headline: 'Tout ce que Saturn sait faire', description: 'Discussions en temps réel, groupes, communautés, appels audio et vidéo, thèmes : tout ce que Saturn sait faire.' },
  news: { title: 'Nouveautés', headline: 'Les nouveautés de Saturn', description: 'Les dernières nouveautés de Saturn, sur le site et l’application mobile.' },
  blog: { title: 'Blog', headline: 'Le blog de Saturn', description: 'Les coulisses de Saturn : comment et pourquoi l’application a été construite.' },
  help: { title: 'Help Center', headline: 'Comment peut-on t’aider ?', description: 'Réponses aux questions fréquentes sur Saturn : discussions, amis, communautés, appels et compte.' },
  terms: { title: 'Conditions d’utilisation', headline: 'Conditions d’utilisation', description: 'Les règles d’utilisation de Saturn.' },
  privacy: { title: 'Politique de confidentialité', headline: 'Politique de confidentialité', description: 'Quelles données Saturn garde, pourquoi, et comment les supprimer.' },
  cookies: { title: 'Politique de cookies', headline: 'Politique de cookies', description: 'Les seuls cookies utilisés par Saturn, et à quoi ils servent.' },
};

/** Métadonnées d'une page : titre d'onglet et description (l'image vient d'opengraph-image.tsx). */
export function pageMetadata(key: PageKey, extra: Metadata = {}): Metadata {
  const page = PAGES[key];
  const title = key === 'home' ? `Saturn · ${page.title}` : `${page.title} · Saturn`;
  return {
    title,
    description: page.description,
    openGraph: { title, description: page.description, siteName: 'Saturn', locale: 'fr_FR', type: 'website' },
    twitter: { card: 'summary_large_image', title, description: page.description },
    ...extra,
  };
}
