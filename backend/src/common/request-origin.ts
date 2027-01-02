/**
 * Origines autorisées à appeler l'API avec les cookies de session : le site
 * (ALLOWED_ORIGINS) et l'application mobile (son schéma saturn://, et exp://
 * d'Expo Go hors production).
 */
export function allowedWebOrigins(): string[] {
  return process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
    : ['http://localhost:3000', 'http://localhost'];
}

export function mobileAppOrigins(): string[] {
  return [
    `${process.env.MOBILE_APP_SCHEME || 'saturn'}://`,
    ...(process.env.NODE_ENV === 'production' ? [] : ['exp://']),
  ];
}

/**
 * Une requête qui porte un en-tête Origin doit venir d'une origine connue.
 * Un navigateur l'envoie toujours pour une requête d'un autre site : c'est ce
 * qui bloque un site piégé qui tenterait d'agir avec la session d'un visiteur
 * (CSRF, détournement du WebSocket). Sans Origin (appli mobile, script), la
 * requête n'a de toute façon accès qu'aux cookies qu'elle fournit elle-même.
 */
export function isTrustedOrigin(
  origin: string | undefined,
  host?: string,
  web: string[] = allowedWebOrigins(),
): boolean {
  if (!origin) return true;
  if (web.includes(origin)) return true;
  if (mobileAppOrigins().some((m) => origin.startsWith(m))) return true;
  // Même hôte que le serveur : les WebSocket de React Native (appli mobile)
  // envoient comme Origin l'adresse du serveur qu'elles appellent.
  try {
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}
