import type { CSSProperties } from 'react';
import { mediaUrl } from './media';

/**
 * Fonds d'écran de discussion (façon WhatsApp).
 *
 * Valeur persistée dans le profil (`user.chatWallpaper`) :
 *  - null / ''            → fond par défaut du thème
 *  - `preset:<id>`        → un des presets ci-dessous
 *  - `url:<https://...>`  → image personnalisée uploadée
 */

const svg = (body: string, w: number, h = w) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`;

// Petits cœurs et étoiles très légers (fond « Cocon »)
const COCOON_SVG = svg(
  `<g fill='#C2410C' fill-opacity='0.07'>` +
    `<path d='M24 34c-6-5-11-8-11-13a5 5 0 0 1 11-2 5 5 0 0 1 11 2c0 5-5 8-11 13z'/>` +
    `<path d='M72 62l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z'/>` +
    `<circle cx='78' cy='20' r='2.5'/><circle cx='20' cy='80' r='2'/>` +
  `</g>`,
  96,
);

// Vagues douces (fond « Dunes »)
const DUNES_SVG = svg(
  `<g fill='none' stroke='#B45309' stroke-opacity='0.08' stroke-width='1.6' stroke-linecap='round'>` +
    `<path d='M0 20c20-10 40-10 60 0s40 10 60 0'/>` +
    `<path d='M0 50c20-10 40-10 60 0s40 10 60 0'/>` +
  `</g>`,
  120, 60,
);

// Pois très fins (fond « Lin »)
const LINEN_SVG = svg(`<circle cx='11' cy='11' r='1.3' fill='#92400E' fill-opacity='0.10'/>`, 22);

// Feuilles stylisées (fond « Jardin »)
const GARDEN_SVG = svg(
  `<g fill='#15803D' fill-opacity='0.07'>` +
    `<path d='M18 34c0-14 10-22 22-22 0 14-10 22-22 22z'/>` +
    `<path d='M80 84c0-12-8-19-18-19 0 12 8 19 18 19z'/>` +
  `</g>`,
  96,
);

export interface WallpaperPreset {
  id: string;
  label: string;
  /** Valeur CSS `background` complète du preset (aussi utilisée pour l'aperçu). */
  css: string;
}

/** Fonds doux et chaleureux : tons pastel, motifs très discrets, bulles toujours lisibles. */
export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'cocoon', label: 'Cocon',
    css: `${COCOON_SVG} repeat, linear-gradient(160deg,#FFF6EC 0%,#FDE8D7 100%)`,
  },
  {
    id: 'peach', label: 'Pêche',
    css: 'radial-gradient(circle at 15% 20%,rgba(255,255,255,0.75) 0%,transparent 45%), radial-gradient(circle at 85% 85%,#F9C9B6 0%,transparent 55%), linear-gradient(150deg,#FFE7DA 0%,#FCD3C1 100%)',
  },
  {
    id: 'aurora', label: 'Aurore',
    css: 'radial-gradient(circle at 10% 10%,#FFE3C2 0%,transparent 50%), radial-gradient(circle at 90% 20%,#FBD3E0 0%,transparent 50%), radial-gradient(circle at 50% 100%,#FFF1C9 0%,transparent 60%), #FDF1EA',
  },
  {
    id: 'dunes', label: 'Dunes',
    css: `${DUNES_SVG} repeat, linear-gradient(180deg,#FBF1E3 0%,#F3DFC6 100%)`,
  },
  {
    id: 'lavender', label: 'Lavande',
    css: 'radial-gradient(circle at 80% 15%,#FBE4EF 0%,transparent 50%), radial-gradient(circle at 15% 85%,#E4DDF7 0%,transparent 55%), linear-gradient(160deg,#F4EFFB 0%,#F9ECF2 100%)',
  },
  {
    id: 'garden', label: 'Jardin',
    css: `${GARDEN_SVG} repeat, linear-gradient(160deg,#F1F7EC 0%,#FBF3E2 100%)`,
  },
  {
    id: 'dawn', label: 'Ciel doux',
    css: 'radial-gradient(circle at 50% 110%,#FFD9BF 0%,transparent 55%), linear-gradient(180deg,#E7F0FA 0%,#F6EEF2 55%,#FDE9DC 100%)',
  },
  {
    id: 'linen', label: 'Lin',
    css: `${LINEN_SVG} repeat, linear-gradient(160deg,#F8F2EA 0%,#EFE5D8 100%)`,
  },
];

/** Anciens presets retirés → fond équivalent le plus proche, pour ne pas perdre le choix enregistré. */
const LEGACY_PRESETS: Record<string, string> = {
  doodle: 'cocoon', dots: 'linen', sunset: 'peach', ocean: 'dawn',
  forest: 'garden', night: 'lavender', candy: 'aurora', gold: 'dunes',
};

/** Remplace un ancien preset retiré par son équivalent actuel. */
export function normalizeWallpaper<T extends string | null | undefined>(value: T): T {
  if (typeof value === 'string' && value.startsWith('preset:')) {
    const id = value.slice(7);
    if (LEGACY_PRESETS[id]) return `preset:${LEGACY_PRESETS[id]}` as T;
  }
  return value;
}

/** Style CSS à appliquer au fil de discussion pour une valeur persistée donnée. */
export function wallpaperStyle(value: string | null | undefined): CSSProperties {
  if (!value) return {};
  if (value.startsWith('preset:')) {
    const id = value.slice(7);
    const preset = WALLPAPER_PRESETS.find((p) => p.id === (LEGACY_PRESETS[id] ?? id));
    return preset ? { background: preset.css } : {};
  }
  if (value.startsWith('url:')) {
    const url = mediaUrl(value.slice(4));
    if (!url) return {};
    // Voile sombre léger pour garder les bulles lisibles sur n'importe quelle photo
    return {
      background: `linear-gradient(rgba(0,0,0,0.28),rgba(0,0,0,0.28)), url("${url}") center / cover no-repeat`,
    };
  }
  return {};
}
