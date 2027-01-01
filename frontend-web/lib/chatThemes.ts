/**
 * Thèmes de discussion, sur le modèle de WhatsApp : un thème associe un fond
 * d'écran et une couleur de messages. On choisit un thème prêt à l'emploi, ou
 * on personnalise les deux séparément.
 *
 * - Thème par défaut : pour toutes les discussions (profil, `chatWallpaper` +
 *   `chatBubble`).
 * - Thème d'une discussion : remplace le thème par défaut pour cette
 *   discussion seulement (`mySettings.themeWallpaper` / `themeBubble`). Visible
 *   par soi seul, sur tous ses appareils.
 */

/** Couleurs des messages (dégradé « #début|#fin » des bulles envoyées). */
export const CHAT_COLORS: { id: string; label: string; value: string }[] = [
  { id: 'clay', label: 'Argile', value: '#C96442|#DA8A6A' },
  { id: 'amber', label: 'Ambre', value: '#C17629|#D48E45' },
  { id: 'orange', label: 'Orange', value: '#F97316|#EAB308' },
  { id: 'red', label: 'Rouge', value: '#EF4444|#F97316' },
  { id: 'pink', label: 'Rose', value: '#EC4899|#F43F5E' },
  { id: 'raspberry', label: 'Framboise', value: '#C026D3|#E879F9' },
  { id: 'purple', label: 'Violet', value: '#7C3AED|#A78BFA' },
  { id: 'indigo', label: 'Indigo', value: '#4F46E5|#818CF8' },
  { id: 'blue', label: 'Bleu', value: '#2563EB|#60A5FA' },
  { id: 'sky', label: 'Ciel', value: '#0284C7|#38BDF8' },
  { id: 'teal', label: 'Turquoise', value: '#0D9488|#2DD4BF' },
  { id: 'green', label: 'Vert', value: '#10B981|#34D399' },
  { id: 'olive', label: 'Olive', value: '#65A30D|#A3E635' },
  { id: 'cocoa', label: 'Cacao', value: '#92400E|#B45309' },
  { id: 'slate', label: 'Ardoise', value: '#475569|#94A3B8' },
  { id: 'graphite', label: 'Graphite', value: '#1F2937|#4B5563' },
];

/** Fonds de couleur unie (onglet « Couleurs unies », comme WhatsApp). */
export const SOLID_WALLPAPERS: { label: string; color: string }[] = [
  { label: 'Sable', color: '#f4ede4' },
  { label: 'Crème', color: '#efe3d3' },
  { label: 'Pêche', color: '#f6e1d3' },
  { label: 'Rose poudré', color: '#f8dde2' },
  { label: 'Lilas', color: '#eadcf3' },
  { label: 'Brume', color: '#dce4f5' },
  { label: 'Lagon', color: '#d6ecef' },
  { label: 'Sauge', color: '#ddebd9' },
  { label: 'Tilleul', color: '#eef0d5' },
  { label: 'Galet', color: '#e6e1da' },
  { label: 'Moka', color: '#3a2e28' },
  { label: 'Nuit', color: '#23222b' },
];

export interface ChatTheme {
  id: string;
  label: string;
  /** null = fond de Saturn */
  wallpaper: string | null;
  /** null = couleur de Saturn */
  bubble: string | null;
}

const color = (id: string) => CHAT_COLORS.find((c) => c.id === id)!.value;

/** Thèmes prêts à l'emploi : un fond et une couleur de messages assortis. */
export const CHAT_THEMES: ChatTheme[] = [
  { id: 'saturn', label: 'Saturn', wallpaper: null, bubble: null },
  { id: 'cocoon', label: 'Cocon', wallpaper: 'preset:cocoon', bubble: color('clay') },
  { id: 'ocean', label: 'Océan', wallpaper: 'preset:dawn', bubble: color('blue') },
  { id: 'garden', label: 'Jardin', wallpaper: 'preset:garden', bubble: color('green') },
  { id: 'lavender', label: 'Lavande', wallpaper: 'preset:lavender', bubble: color('purple') },
  { id: 'peach', label: 'Pêche', wallpaper: 'preset:peach', bubble: color('orange') },
  { id: 'aurora', label: 'Aurore', wallpaper: 'preset:aurora', bubble: color('pink') },
  { id: 'dunes', label: 'Dunes', wallpaper: 'preset:dunes', bubble: color('amber') },
  { id: 'linen', label: 'Lin', wallpaper: 'preset:linen', bubble: color('slate') },
  { id: 'lagoon', label: 'Lagon', wallpaper: 'color:#d6ecef', bubble: color('teal') },
  { id: 'sand', label: 'Sable', wallpaper: 'color:#f4ede4', bubble: color('cocoa') },
  { id: 'night', label: 'Nuit', wallpaper: 'color:#23222b', bubble: color('indigo') },
];

/** Thème prêt à l'emploi correspondant exactement à un couple fond / couleur. */
export function matchTheme(wallpaper: string | null, bubble: string | null) {
  return CHAT_THEMES.find((t) => t.wallpaper === (wallpaper ?? null) && (t.bubble ?? null) === (bubble ?? null));
}

export function colorLabel(bubble: string | null | undefined) {
  if (!bubble) return 'Saturn';
  return CHAT_COLORS.find((c) => c.value.toUpperCase() === bubble.toUpperCase())?.label ?? 'Personnalisée';
}

/** Nom lisible d'un thème (prêt à l'emploi, ou « Personnalisé »). */
export function themeLabel(wallpaper: string | null | undefined, bubble: string | null | undefined) {
  return matchTheme(wallpaper ?? null, bubble ?? null)?.label ?? 'Personnalisé';
}

/**
 * Thème affiché dans une discussion. Le thème propre à la discussion forme un
 * tout (fond + couleur) : s'il existe, il remplace entièrement le thème par
 * défaut ; sinon la discussion suit le thème par défaut.
 */
export function effectiveTheme(
  settings: { themeWallpaper?: string | null; themeBubble?: string | null } | null | undefined,
  defaults: { wallpaper: string | null; bubble: string | null },
): { wallpaper: string | null; bubble: string | null; custom: boolean } {
  if (settings?.themeWallpaper || settings?.themeBubble) {
    return { wallpaper: settings.themeWallpaper ?? null, bubble: settings.themeBubble ?? null, custom: true };
  }
  return { ...defaults, custom: false };
}
