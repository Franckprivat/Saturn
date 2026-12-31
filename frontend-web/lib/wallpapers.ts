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
const cocoon = (fill: string, op: number) => svg(
  `<g fill='${fill}' fill-opacity='${op}'>` +
    `<path d='M24 34c-6-5-11-8-11-13a5 5 0 0 1 11-2 5 5 0 0 1 11 2c0 5-5 8-11 13z'/>` +
    `<path d='M72 62l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z'/>` +
    `<circle cx='78' cy='20' r='2.5'/><circle cx='20' cy='80' r='2'/>` +
  `</g>`,
  96,
);

// Vagues douces (fond « Dunes »)
const dunes = (stroke: string, op: number) => svg(
  `<g fill='none' stroke='${stroke}' stroke-opacity='${op}' stroke-width='1.6' stroke-linecap='round'>` +
    `<path d='M0 20c20-10 40-10 60 0s40 10 60 0'/>` +
    `<path d='M0 50c20-10 40-10 60 0s40 10 60 0'/>` +
  `</g>`,
  120, 60,
);

// Pois très fins (fond « Lin »)
const linen = (fill: string, op: number) => svg(`<circle cx='11' cy='11' r='1.3' fill='${fill}' fill-opacity='${op}'/>`, 22);

// Feuilles stylisées (fond « Jardin »)
const garden = (fill: string, op: number) => svg(
  `<g fill='${fill}' fill-opacity='${op}'>` +
    `<path d='M18 34c0-14 10-22 22-22 0 14-10 22-22 22z'/>` +
    `<path d='M80 84c0-12-8-19-18-19 0 12 8 19 18 19z'/>` +
  `</g>`,
  96,
);

/**
 * Version sombre d'un fond : la teinte du preset posée en voile léger sur le
 * fond du thème sombre choisi (Dark, Midnight, Solarized, Forest), pour que le
 * fil reste dans l'ambiance du thème et que les bulles ressortent.
 */
const onDark = (...layers: string[]) => [...layers, 'var(--sat-void)'].join(', ');

export interface WallpaperPreset {
  id: string;
  label: string;
  /** Valeur CSS `background` complète du preset (aussi utilisée pour l'aperçu). */
  css: string;
  /** Même fond pour les thèmes sombres : mêmes motifs, très atténués, sur le fond du thème. */
  dark: string;
}

/** Fonds doux et chaleureux : tons pastel, motifs très discrets, bulles toujours lisibles. */
export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'cocoon', label: 'Cocon',
    css: `${cocoon('#C2410C', 0.07)} repeat, linear-gradient(160deg,#FFF6EC 0%,#FDE8D7 100%)`,
    dark: onDark(`${cocoon('#F4B183', 0.06)} repeat`, 'linear-gradient(160deg,rgba(244,177,131,0.06) 0%,rgba(244,177,131,0.02) 100%)'),
  },
  {
    id: 'peach', label: 'Pêche',
    css: 'radial-gradient(circle at 15% 20%,rgba(255,255,255,0.75) 0%,transparent 45%), radial-gradient(circle at 85% 85%,#F9C9B6 0%,transparent 55%), linear-gradient(150deg,#FFE7DA 0%,#FCD3C1 100%)',
    dark: onDark('radial-gradient(circle at 85% 85%,rgba(249,160,130,0.10) 0%,transparent 55%)', 'linear-gradient(150deg,rgba(249,180,150,0.05) 0%,rgba(249,160,130,0.03) 100%)'),
  },
  {
    id: 'aurora', label: 'Aurore',
    css: 'radial-gradient(circle at 10% 10%,#FFE3C2 0%,transparent 50%), radial-gradient(circle at 90% 20%,#FBD3E0 0%,transparent 50%), radial-gradient(circle at 50% 100%,#FFF1C9 0%,transparent 60%), #FDF1EA',
    dark: onDark('radial-gradient(circle at 10% 10%,rgba(255,200,140,0.08) 0%,transparent 50%)', 'radial-gradient(circle at 90% 20%,rgba(240,150,190,0.08) 0%,transparent 50%)', 'radial-gradient(circle at 50% 100%,rgba(255,220,140,0.06) 0%,transparent 60%)'),
  },
  {
    id: 'dunes', label: 'Dunes',
    css: `${dunes('#B45309', 0.08)} repeat, linear-gradient(180deg,#FBF1E3 0%,#F3DFC6 100%)`,
    dark: onDark(`${dunes('#E8B57A', 0.07)} repeat`, 'linear-gradient(180deg,rgba(232,181,122,0.02) 0%,rgba(232,181,122,0.06) 100%)'),
  },
  {
    id: 'lavender', label: 'Lavande',
    css: 'radial-gradient(circle at 80% 15%,#FBE4EF 0%,transparent 50%), radial-gradient(circle at 15% 85%,#E4DDF7 0%,transparent 55%), linear-gradient(160deg,#F4EFFB 0%,#F9ECF2 100%)',
    dark: onDark('radial-gradient(circle at 80% 15%,rgba(240,160,200,0.08) 0%,transparent 50%)', 'radial-gradient(circle at 15% 85%,rgba(170,150,240,0.10) 0%,transparent 55%)'),
  },
  {
    id: 'garden', label: 'Jardin',
    css: `${garden('#15803D', 0.07)} repeat, linear-gradient(160deg,#F1F7EC 0%,#FBF3E2 100%)`,
    dark: onDark(`${garden('#86C79A', 0.07)} repeat`, 'linear-gradient(160deg,rgba(134,199,154,0.05) 0%,rgba(232,200,140,0.03) 100%)'),
  },
  {
    id: 'dawn', label: 'Ciel doux',
    css: 'radial-gradient(circle at 50% 110%,#FFD9BF 0%,transparent 55%), linear-gradient(180deg,#E7F0FA 0%,#F6EEF2 55%,#FDE9DC 100%)',
    dark: onDark('radial-gradient(circle at 50% 110%,rgba(255,180,130,0.09) 0%,transparent 55%)', 'linear-gradient(180deg,rgba(140,180,230,0.06) 0%,transparent 60%)'),
  },
  {
    id: 'linen', label: 'Lin',
    css: `${linen('#92400E', 0.10)} repeat, linear-gradient(160deg,#F8F2EA 0%,#EFE5D8 100%)`,
    dark: onDark(`${linen('#E8C9A8', 0.10)} repeat`, 'linear-gradient(160deg,rgba(232,201,168,0.04) 0%,rgba(232,201,168,0.02) 100%)'),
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
    // `--sat-wp-dark` : repris par globals.css quand un thème sombre est actif
    return preset ? ({ background: preset.css, '--sat-wp-dark': preset.dark } as CSSProperties) : {};
  }
  if (value.startsWith('url:')) {
    const url = mediaUrl(value.slice(4));
    if (!url) return {};
    // Voile sombre léger pour garder les bulles lisibles sur n'importe quelle photo,
    // plus marqué en thème sombre pour que la photo ne tranche pas avec le reste.
    const photo = `url("${url}") center / cover no-repeat`;
    return {
      background: `linear-gradient(rgba(0,0,0,0.28),rgba(0,0,0,0.28)), ${photo}`,
      '--sat-wp-dark': `linear-gradient(rgba(0,0,0,0.55),rgba(0,0,0,0.55)), ${photo}`,
    } as CSSProperties;
  }
  return {};
}
