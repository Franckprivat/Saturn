/**
 * Services de push des navigateurs. Le serveur envoie une requête HTTP à
 * l'adresse d'abonnement fournie par le client : sans cette liste, un
 * utilisateur pourrait lui faire contacter une adresse interne
 * (https://localhost, 10.x, métadonnées du cloud…).
 */
const PUSH_HOST_SUFFIXES = [
  'fcm.googleapis.com', // Chrome, Edge (Chromium), Opera, Brave
  'android.googleapis.com', // anciens abonnements Chrome
  'push.services.mozilla.com', // Firefox
  'push.apple.com', // Safari (web.push.apple.com)
  'notify.windows.com', // Edge (WNS)
];

/** Vrai si l'adresse est en HTTPS (port par défaut) sur un service de push connu. */
export function isAllowedPushEndpoint(endpoint: unknown): boolean {
  if (typeof endpoint !== 'string') return false;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.port || url.username || url.password)
    return false;
  const host = url.hostname.toLowerCase();
  return PUSH_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
}
