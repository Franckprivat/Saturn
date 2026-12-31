import { SERVER_URL } from '@/lib/config';

/** Accepte un lien complet (https://…/communities/join/abc, saturn://…) ou le code seul. */
export function extractInviteToken(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/join\/([^/?#\s]+)/);
  return match ? match[1] : trimmed.split(/[/?#]/).filter(Boolean).pop() || '';
}

/**
 * Lien d'invitation à partager. Il pointe vers le site, qui ouvre la page
 * d'aperçu ; sans serveur en ligne (développement local), on ne partage que le code.
 */
export function inviteUrl(token: string): string | null {
  return SERVER_URL.startsWith('https://') ? `${SERVER_URL}/communities/join/${token}` : null;
}

export function inviteMessage(communityName: string, token: string): string {
  const url = inviteUrl(token);
  return url
    ? `Rejoins « ${communityName} » sur Saturn : ${url}\nOu colle ce code dans Communautés > Rejoindre : ${token}`
    : `Rejoins « ${communityName} » sur Saturn : colle ce code dans Communautés > Rejoindre : ${token}`;
}
