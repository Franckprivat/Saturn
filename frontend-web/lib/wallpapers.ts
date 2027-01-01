import type { CSSProperties } from 'react';
import { mediaUrl } from './media';

/**
 * Fonds d'écran de discussion (façon WhatsApp).
 *
 * Valeur persistée dans le profil (`user.chatWallpaper`) :
 *  - null / ''            → fond par défaut du thème
 *  - `preset:<id>`        → un des presets ci-dessous
 *  - `color:#rrggbb`      → une couleur unie
 *  - `url:<https://...>`  → image personnalisée uploadée
 *  - `url:<https://...>#fit=cover&x=50&y=30&o=70`
 *                         → même image, avec son cadrage et sa transparence
 *                           (voir `parseCustomWallpaper`)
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
  if (value.startsWith('color:')) {
    const c = value.slice(6);
    if (!/^#[0-9a-f]{6}$/i.test(c)) return {};
    // En thème sombre, une couleur claire devient un voile léger sur le fond du thème
    // (les bulles restent lisibles) ; une couleur sombre reste telle quelle.
    const dark = isDarkColor(c) ? c : `linear-gradient(color-mix(in srgb, ${c} 10%, transparent), color-mix(in srgb, ${c} 10%, transparent)), var(--sat-void)`;
    // Fond sombre : heures et textes discrets passent en clair pour rester lisibles
    const light: Record<string, string> = isDarkColor(c) ? { '--sat-faint': 'rgba(255,255,255,0.62)', '--sat-muted': 'rgba(255,255,255,0.72)' } : {};
    return { background: c, '--sat-wp-dark': dark, ...light } as CSSProperties;
  }
  if (value.startsWith('preset:')) {
    const id = value.slice(7);
    const preset = WALLPAPER_PRESETS.find((p) => p.id === (LEGACY_PRESETS[id] ?? id));
    // `--sat-wp-dark` : repris par globals.css quand un thème sombre est actif
    return preset ? ({ background: preset.css, '--sat-wp-dark': preset.dark } as CSSProperties) : {};
  }
  if (value.startsWith('url:')) {
    const { src, fit, x, y, opacity } = parseCustomWallpaper(value)!;
    const url = mediaUrl(src);
    if (!url) return {};
    const photo = fit === 'contain'
      ? `url("${url}") center / contain no-repeat`
      : `url("${url}") ${x}% ${y}% / cover no-repeat`;
    if (opacity === null) {
      // Ancien réglage (aucun cadrage choisi) : voile sombre léger pour garder les
      // bulles lisibles, plus marqué en thème sombre pour que la photo ne tranche pas.
      return {
        background: `linear-gradient(rgba(0,0,0,0.28),rgba(0,0,0,0.28)), ${photo}, var(--sat-main)`,
        '--sat-wp-dark': `linear-gradient(rgba(0,0,0,0.55),rgba(0,0,0,0.55)), ${photo}, var(--sat-main)`,
      } as CSSProperties;
    }
    // Transparence choisie : la photo se fond dans le fond du thème (clair ou sombre)
    // d'autant plus qu'elle est réglée transparente, et les messages ressortent.
    const veil = `color-mix(in srgb, var(--sat-main) ${100 - opacity}%, transparent)`;
    const css = `linear-gradient(${veil},${veil}), ${photo}, var(--sat-main)`;
    return { background: css, '--sat-wp-dark': css } as CSSProperties;
  }
  return {};
}

/** Couleur assez sombre pour porter du texte clair (fonds « Nuit », « Moka »…). */
export function isDarkColor(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 110;
}

// ─── Image personnalisée : cadrage et transparence ─────────────────────────

export interface CustomWallpaper {
  /** Adresse de l'image (telle qu'uploadée). */
  src: string;
  /** `cover` : l'image remplit le fond (cadrée sur x/y) · `contain` : image entière, centrée. */
  fit: 'cover' | 'contain';
  /** Point de l'image placé au centre du cadre, en % (50/50 = centrée). */
  x: number;
  y: number;
  /** Visibilité de l'image en % (100 = bien visible, 20 = très transparente). null = ancien voile. */
  opacity: number | null;
}

export const WALLPAPER_OPACITY_MIN = 15;
export const WALLPAPER_OPACITY_DEFAULT = 80;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Lit une valeur `url:<adresse>#fit=…&x=…&y=…&o=…` (null si ce n'est pas une image perso). */
export function parseCustomWallpaper(value: string | null | undefined): CustomWallpaper | null {
  if (!value?.startsWith('url:')) return null;
  const raw = value.slice(4);
  const hash = raw.indexOf('#');
  const src = hash >= 0 ? raw.slice(0, hash) : raw;
  const params = new URLSearchParams(hash >= 0 ? raw.slice(hash + 1) : '');
  const num = (k: string, def: number, min: number, max: number) => {
    const n = Number(params.get(k));
    return params.has(k) && Number.isFinite(n) ? clamp(Math.round(n), min, max) : def;
  };
  return {
    src,
    fit: params.get('fit') === 'contain' ? 'contain' : 'cover',
    x: num('x', 50, 0, 100),
    y: num('y', 50, 0, 100),
    opacity: params.has('o') ? num('o', WALLPAPER_OPACITY_DEFAULT, WALLPAPER_OPACITY_MIN, 100) : null,
  };
}

/** Réécrit la valeur persistée d'une image perso avec son cadrage et sa transparence. */
export function formatCustomWallpaper(w: CustomWallpaper): string {
  const o = w.opacity ?? WALLPAPER_OPACITY_DEFAULT;
  return `url:${w.src}#fit=${w.fit}&x=${Math.round(w.x)}&y=${Math.round(w.y)}&o=${Math.round(o)}`;
}
