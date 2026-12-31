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

function luminance(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/**
 * Couleur du QR code : la couleur d'accent de Saturn, assombrie si elle est trop
 * claire pour qu'un téléphone lise le code sur fond blanc (contraste ≥ 4:1).
 */
export function qrColor(hex: string) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return '#1F1E1D';
  let [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (let i = 0; i < 10; i++) {
    const cur = `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
    if (1.05 / (luminance(cur) + 0.05) >= 4) return cur;
    [r, g, b] = [r, g, b].map((c) => Math.round(c * 0.85));
  }
  return '#1F1E1D';
}

export function displayName(u: { nickname?: string | null; name?: string | null; email?: string | null }) {
  return u.nickname?.trim() || u.name?.trim() || u.email?.split('@')[0] || 'Moi';
}
