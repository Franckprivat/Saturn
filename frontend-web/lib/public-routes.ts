/**
 * Pages accessibles sans être connecté, partagées par le middleware (accès
 * aux pages) et le client API (retour à l'accueil quand la session expire).
 * Toute autre page exige une session : sans elle, le visiteur est renvoyé
 * sur la page d'accueil.
 */

/** Pages publiques exactes */
export const PUBLIC_ROUTES = ['/', '/login', '/signup', '/forgot-password', '/reset-password', '/fonctionnalites', '/nouveautes', '/blog', '/aide'];

/** Sections publiques : pages légales, centre d'aide, articles du blog, profils partagés (lien ou QR code) */
export const PUBLIC_PREFIXES = ['/legal/', '/aide/', '/blog/', '/u/'];

/** Liens d'invitation : connexion demandée, puis retour sur l'invitation */
export const INVITE_PREFIXES = ['/join/', '/communities/join/'];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_ROUTES.includes(pathname) || PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}
