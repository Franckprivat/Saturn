/**
 * Partage du profil : lien stable (/u/<jeton>) et QR code qui expire.
 * Le serveur garde la logique des jetons ; ici, seulement l'affichage.
 */

export type Relation = 'self' | 'friend' | 'pending_sent' | 'pending_received' | 'blocked' | 'none';

export interface SharedProfile {
  nickname: string;
  image: string | null;
  avatarColor: string | null;
  bio: string | null;
  /** Présents seulement quand le visiteur est connecté. */
  id?: string;
  relation?: Relation;
}

export interface ShareLink {
  token: string;
  url: string;
}

export interface ShareQr extends ShareLink {
  expiresAt: string;
  ttlSeconds: number;
}

const TOKEN = '[A-Za-z0-9_-]{12,32}(?:\\.[0-9a-z]{1,10}\\.[A-Za-z0-9_-]{22})?';

/** Retrouve le jeton dans un lien Saturn (https://…/u/<jeton>, saturn://u/<jeton>) ou un jeton seul. */
export function extractShareToken(text: string): string | null {
  const t = text.trim();
  const inUrl = t.match(new RegExp(`/u/(${TOKEN})(?:[/?#]|$)`));
  if (inUrl) return inUrl[1];
  return new RegExp(`^${TOKEN}$`).test(t) ? t : null;
}

/** Adresse publique du profil sur ce site. */
export function profileUrl(token: string) {
  return `${window.location.origin}/u/${token}`;
}

/** Couleur du QR code : gris anthracite, discret et lisible par tous les téléphones. */
export const QR_INK = '#2B2A27';

export function displayName(u: { nickname?: string | null; name?: string | null; email?: string | null }) {
  return u.nickname?.trim() || u.name?.trim() || u.email?.split('@')[0] || 'Moi';
}
