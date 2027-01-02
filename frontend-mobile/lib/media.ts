import { readable } from '@/lib/color';
import { SERVER_URL } from './config';

const LEGACY_HOSTS = new Set(['localhost', '127.0.0.1']);

/**
 * Résout une URL de média stockée par le backend (même logique que le site) :
 * - `/uploads/xxx` (relatif)                → `<serveur>/uploads/xxx`
 * - `http://localhost:3001/uploads/xxx`     → réécrite vers le serveur courant
 * - URL absolue externe (DiceBear, R2…)     → inchangée
 */
export function mediaUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('/uploads/')) return `${SERVER_URL}${url}`;
  const match = url.match(/^https?:\/\/([^/:]+)(?::\d+)?(\/uploads\/.*)$/);
  if (match && LEGACY_HOSTS.has(match[1])) return `${SERVER_URL}${match[2]}`;
  return url;
}

/**
 * Couleur d'avatar : le site stocke des classes Tailwind
 * (« from-[#2563EB] to-[#60A5FA] ») ; on en extrait les couleurs hexadécimales.
 */
export function avatarColors(avatarColor: string | null | undefined): [string, string] {
  const hexes = avatarColor?.match(/#[0-9a-fA-F]{3,8}/g);
  // Une seule teinte : la première couleur puis une nuance plus foncée,
  // assez sombres pour l'initiale blanche (même rendu que sur le site)
  const base = hexes?.[0]?.length === 7 ? hexes[0] : '#9D5A14';
  return [readable(base, 4.5), readable(base, 7)];
}
