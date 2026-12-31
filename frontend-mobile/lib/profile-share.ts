/**
 * Partage du profil (même logique que le site) : lien stable /u/<jeton>
 * et QR code qui expire au bout de quelques minutes.
 */

export type Relation = 'self' | 'friend' | 'pending_sent' | 'pending_received' | 'blocked' | 'none';

export interface SharedProfile {
  nickname: string;
  image: string | null;
  avatarColor: string | null;
  bio: string | null;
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

/** Carte de contact envoyée dans une discussion (message de type PROFILE). */
export interface ProfileCardMeta {
  userId: string;
  nickname: string;
  image?: string | null;
  avatarColor?: string | null;
  bio?: string | null;
  token: string;
}

const TOKEN = '[A-Za-z0-9_-]{12,32}(?:\\.[0-9a-z]{1,10}\\.[A-Za-z0-9_-]{22})?';

/** Retrouve le jeton dans un lien Saturn (https://…/u/<jeton>, saturn://u/<jeton>) ou un jeton seul. */
export function extractShareToken(text: string): string | null {
  const t = text.trim();
  const inUrl = t.match(new RegExp(`(?:/|^saturn://)u/(${TOKEN})(?:[/?#]|$)`));
  if (inUrl) return inUrl[1];
  return new RegExp(`^${TOKEN}$`).test(t) ? t : null;
}
