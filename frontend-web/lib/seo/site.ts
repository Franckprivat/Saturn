/*
 * Adresse publique du site, pour les liens absolus (balises canoniques, plan du
 * site, données structurées, images d'aperçu). À définir en production avec
 * NEXT_PUBLIC_SITE_URL (ex. https://saturn.example.com) ; à défaut on reprend
 * NEXT_PUBLIC_AUTH_URL, qui vaut l'adresse publique derrière Nginx (Docker).
 */
function readSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_AUTH_URL || 'http://localhost:3000';
  try {
    return new URL(raw).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export const SITE_URL = readSiteUrl();
export const SITE_NAME = 'Saturn';

/** Lien absolu vers une page du site */
export const absoluteUrl = (path = '/') => `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;

/** Description courte de Saturn, reprise partout (moteurs de recherche, assistants IA) */
export const SITE_DESCRIPTION =
  'Saturn est une application de messagerie qui réunit discussions privées, groupes, communautés avec salons textuels et vocaux, et appels audio et vidéo, sur le web et sur mobile (iOS et Android).';
