import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { Colors } from '@/constants/theme';
import { mediaUrl } from '@/lib/media';
import { readable } from '@/lib/color';

export { readable };

/**
 * Thèmes de discussion, sur le modèle de WhatsApp : un thème associe un fond
 * et une couleur de messages. Mêmes valeurs que le site (frontend-web/lib/chatThemes.ts).
 * - Thème par défaut : profil (`chatWallpaper` + `chatBubble`).
 * - Thème d'une discussion : ses réglages (`themeWallpaper` / `themeBubble`),
 *   visible par soi seul, sur tous ses appareils.
 */
export const BUBBLE_COLORS: { id: string; label: string; value: string }[] = [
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

/** Fonds de couleur unie (onglet « Couleurs unies »). */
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
  wallpaper: string | null;
  bubble: string | null;
}

const colorOf = (id: string) => BUBBLE_COLORS.find((c) => c.id === id)!.value;

/** Thèmes prêts à l'emploi : un fond et une couleur assortis. */
export const CHAT_THEMES: ChatTheme[] = [
  { id: 'saturn', label: 'Saturn', wallpaper: null, bubble: null },
  { id: 'cocoon', label: 'Cocon', wallpaper: 'preset:cocoon', bubble: colorOf('clay') },
  { id: 'ocean', label: 'Océan', wallpaper: 'preset:dawn', bubble: colorOf('blue') },
  { id: 'garden', label: 'Jardin', wallpaper: 'preset:garden', bubble: colorOf('green') },
  { id: 'lavender', label: 'Lavande', wallpaper: 'preset:lavender', bubble: colorOf('purple') },
  { id: 'peach', label: 'Pêche', wallpaper: 'preset:peach', bubble: colorOf('orange') },
  { id: 'aurora', label: 'Aurore', wallpaper: 'preset:aurora', bubble: colorOf('pink') },
  { id: 'dunes', label: 'Dunes', wallpaper: 'preset:dunes', bubble: colorOf('amber') },
  { id: 'linen', label: 'Lin', wallpaper: 'preset:linen', bubble: colorOf('slate') },
  { id: 'lagoon', label: 'Lagon', wallpaper: 'color:#d6ecef', bubble: colorOf('teal') },
  { id: 'sand', label: 'Sable', wallpaper: 'color:#f4ede4', bubble: colorOf('cocoa') },
  { id: 'night', label: 'Nuit', wallpaper: 'color:#23222b', bubble: colorOf('indigo') },
];

export function matchTheme(wallpaper: string | null | undefined, bubble: string | null | undefined) {
  return CHAT_THEMES.find(
    (t) => t.wallpaper === (wallpaper ?? null) && (t.bubble ?? '').toUpperCase() === (bubble ?? '').toUpperCase(),
  );
}

export function themeLabel(wallpaper: string | null | undefined, bubble: string | null | undefined) {
  return matchTheme(wallpaper, bubble)?.label ?? 'Personnalisé';
}

/**
 * Thème affiché dans une discussion : le thème propre à la discussion forme un
 * tout (fond + couleur) ; sans lui, la discussion suit le thème par défaut.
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

/** Couleur d'accent de Saturn (réglage Apparence), utilisée quand aucune couleur n'est choisie. */
export const defaultBubble = () => `${Colors.primary}|${Colors.secondary}`;

export function colorLabel(value: string | null | undefined) {
  if (!value) return 'Saturn';
  return BUBBLE_COLORS.find((c) => c.value.toUpperCase() === value.toUpperCase())?.label ?? 'Personnalisée';
}

/**
 * Fonds de discussion : mêmes noms, mêmes tons et mêmes petits motifs
 * (cœurs, vagues, pois, feuilles, voir PresetMotif) que sur le site. `dark` : même fond pour les thèmes sombres, la teinte du preset posée en
 * voile léger sur le fond du thème (comme sur le site).
 */
export const WALLPAPER_PRESETS: { id: string; label: string; color: string; image: string; dark: string }[] = [
  { id: 'cocoon', label: 'Cocon', color: '#FFF6EC', image: 'linear-gradient(160deg, #FFF6EC 0%, #FDE8D7 100%)',
    dark: 'linear-gradient(160deg, rgba(244,177,131,0.07) 0%, rgba(244,177,131,0.02) 100%)',
  },
  {
    id: 'peach',
    label: 'Pêche',
    color: '#FFE7DA',
    image:
      'radial-gradient(circle at 15% 20%, rgba(255,255,255,0.75) 0%, transparent 45%), radial-gradient(circle at 85% 85%, #F9C9B6 0%, transparent 55%), linear-gradient(150deg, #FFE7DA 0%, #FCD3C1 100%)',
    dark:
      'radial-gradient(circle at 85% 85%, rgba(249,160,130,0.10) 0%, transparent 55%), linear-gradient(150deg, rgba(249,180,150,0.05) 0%, rgba(249,160,130,0.03) 100%)',
  },
  {
    id: 'aurora',
    label: 'Aurore',
    color: '#FDF1EA',
    image:
      'radial-gradient(circle at 10% 10%, #FFE3C2 0%, transparent 50%), radial-gradient(circle at 90% 20%, #FBD3E0 0%, transparent 50%), radial-gradient(circle at 50% 100%, #FFF1C9 0%, transparent 60%)',
    dark:
      'radial-gradient(circle at 10% 10%, rgba(255,200,140,0.08) 0%, transparent 50%), radial-gradient(circle at 90% 20%, rgba(240,150,190,0.08) 0%, transparent 50%), radial-gradient(circle at 50% 100%, rgba(255,220,140,0.06) 0%, transparent 60%)',
  },
  { id: 'dunes', label: 'Dunes', color: '#FBF1E3', image: 'linear-gradient(180deg, #FBF1E3 0%, #F3DFC6 100%)',
    dark: 'linear-gradient(180deg, rgba(232,181,122,0.02) 0%, rgba(232,181,122,0.07) 100%)',
  },
  {
    id: 'lavender',
    label: 'Lavande',
    color: '#F4EFFB',
    image:
      'radial-gradient(circle at 80% 15%, #FBE4EF 0%, transparent 50%), radial-gradient(circle at 15% 85%, #E4DDF7 0%, transparent 55%), linear-gradient(160deg, #F4EFFB 0%, #F9ECF2 100%)',
    dark:
      'radial-gradient(circle at 80% 15%, rgba(240,160,200,0.08) 0%, transparent 50%), radial-gradient(circle at 15% 85%, rgba(170,150,240,0.10) 0%, transparent 55%)',
  },
  { id: 'garden', label: 'Jardin', color: '#F1F7EC', image: 'linear-gradient(160deg, #F1F7EC 0%, #FBF3E2 100%)',
    dark: 'linear-gradient(160deg, rgba(134,199,154,0.06) 0%, rgba(232,200,140,0.03) 100%)',
  },
  {
    id: 'dawn',
    label: 'Ciel doux',
    color: '#E7F0FA',
    image:
      'radial-gradient(circle at 50% 110%, #FFD9BF 0%, transparent 55%), linear-gradient(180deg, #E7F0FA 0%, #F6EEF2 55%, #FDE9DC 100%)',
    dark:
      'radial-gradient(circle at 50% 110%, rgba(255,180,130,0.09) 0%, transparent 55%), linear-gradient(180deg, rgba(140,180,230,0.06) 0%, transparent 60%)',
  },
  { id: 'linen', label: 'Lin', color: '#F8F2EA', image: 'linear-gradient(160deg, #F8F2EA 0%, #EFE5D8 100%)',
    dark: 'linear-gradient(160deg, rgba(232,201,168,0.05) 0%, rgba(232,201,168,0.02) 100%)',
  },
];

/** Anciens fonds retirés du site → équivalent actuel (même table que le site). */
const LEGACY_PRESETS: Record<string, string> = {
  doodle: 'cocoon', dots: 'linen', sunset: 'peach', ocean: 'dawn',
  forest: 'garden', night: 'lavender', candy: 'aurora', gold: 'dunes',
};

export function findPreset(value: string | null | undefined) {
  if (!value?.startsWith('preset:')) return undefined;
  const id = value.slice(7);
  return WALLPAPER_PRESETS.find((p) => p.id === (LEGACY_PRESETS[id] ?? id));
}

export function wallpaperLabel(value: string | null | undefined) {
  if (!value) return 'Par défaut';
  if (value.startsWith('url:')) return 'Image perso';
  if (value.startsWith('color:')) return SOLID_WALLPAPERS.find((w) => `color:${w.color}` === value)?.label ?? 'Couleur unie';
  return findPreset(value)?.label ?? 'Par défaut';
}

/**
 * Image de fond perso, avec son cadrage et sa transparence (même format que le site) :
 * `url:<adresse>#fit=cover&x=50&y=30&o=70`.
 */
export interface CustomWallpaper {
  src: string;
  /** `cover` : l'image remplit le fond (cadrée sur x/y) · `contain` : image entière, centrée. */
  fit: 'cover' | 'contain';
  /** Point de l'image placé au centre du cadre, en % (50/50 = centrée). */
  x: number;
  y: number;
  /** Visibilité de l'image en % (100 = bien visible). null = ancien voile sombre. */
  opacity: number | null;
}

export const WALLPAPER_OPACITY_MIN = 15;
export const WALLPAPER_OPACITY_DEFAULT = 80;

const clampN = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function parseCustomWallpaper(value: string | null | undefined): CustomWallpaper | null {
  if (!value?.startsWith('url:')) return null;
  const raw = value.slice(4);
  const hash = raw.indexOf('#');
  const src = hash >= 0 ? raw.slice(0, hash) : raw;
  const params: Record<string, string> = {};
  if (hash >= 0) {
    for (const part of raw.slice(hash + 1).split('&')) {
      const [k, v] = part.split('=');
      if (k && v !== undefined) params[k] = v;
    }
  }
  const num = (k: string, def: number, min: number, max: number) => {
    const n = Number(params[k]);
    return k in params && Number.isFinite(n) ? clampN(Math.round(n), min, max) : def;
  };
  return {
    src,
    fit: params.fit === 'contain' ? 'contain' : 'cover',
    x: num('x', 50, 0, 100),
    y: num('y', 50, 0, 100),
    opacity: 'o' in params ? num('o', WALLPAPER_OPACITY_DEFAULT, WALLPAPER_OPACITY_MIN, 100) : null,
  };
}

export function formatCustomWallpaper(w: CustomWallpaper): string {
  const o = w.opacity ?? WALLPAPER_OPACITY_DEFAULT;
  return `url:${w.src}#fit=${w.fit}&x=${Math.round(w.x)}&y=${Math.round(w.y)}&o=${Math.round(o)}`;
}

/** Adresse affichable de l'image perso d'une valeur de fond (sans ses réglages). */
export function customWallpaperUri(value: string | null | undefined) {
  const wp = parseCustomWallpaper(value);
  return wp ? mediaUrl(wp.src) : undefined;
}

/** Couleur assez sombre pour porter du texte clair (fonds « Nuit », « Moka »…). */
export function isDarkColor(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 110;
}

/**
 * Fond uni. En thème sombre, une couleur claire devient un voile léger sur le
 * fond du thème (comme sur le site), pour garder les bulles lisibles.
 */
export function solidWallpaperStyle(hex: string): ViewStyle {
  if (!Colors.isDark || isDarkColor(hex)) return { backgroundColor: hex };
  return { backgroundColor: Colors.bg, backgroundImage: `linear-gradient(${hex}1a, ${hex}1a)` } as ViewStyle;
}

/** Style d'une vignette de fond (preset, couleur unie ou rien). */
export function wallpaperTileStyle(value: string | null | undefined): ViewStyle {
  if (value?.startsWith('color:')) return solidWallpaperStyle(value.slice(6));
  const p = findPreset(value);
  if (!p) return { backgroundColor: Colors.bg };
  return (Colors.isDark ? { backgroundColor: Colors.bg, backgroundImage: p.dark } : { backgroundColor: p.color, backgroundImage: p.image }) as ViewStyle;
}

/** Fond de discussion en couche absolue, derrière les messages. */
export function Wallpaper({ value, style }: { value: string | null | undefined; style?: ViewStyle }) {
  const wp = parseCustomWallpaper(value);
  if (wp) {
    const uri = mediaUrl(wp.src);
    if (!uri) return null;
    return (
      <View style={[StyleSheet.absoluteFill, { backgroundColor: Colors.bg }, style]} pointerEvents="none">
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit={wp.fit}
          contentPosition={wp.fit === 'cover' ? { left: `${wp.x}%`, top: `${wp.y}%` } : 'center'}
          transition={150}
        />
        {wp.opacity === null ? (
          // Ancien réglage : voile sombre pour garder les bulles lisibles (plus marqué en thème sombre)
          <View style={[StyleSheet.absoluteFill, { backgroundColor: Colors.isDark ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.28)' }]} />
        ) : (
          // Transparence choisie : la photo se fond dans le fond du thème, les messages ressortent
          <View style={[StyleSheet.absoluteFill, { backgroundColor: Colors.bg, opacity: 1 - wp.opacity / 100 }]} />
        )}
      </View>
    );
  }
  if (value?.startsWith('color:')) {
    const c = value.slice(6);
    if (!/^#[0-9a-f]{6}$/i.test(c)) return null;
    return <View pointerEvents="none" style={[StyleSheet.absoluteFill, solidWallpaperStyle(c), style]} />;
  }
  const preset = findPreset(value);
  if (!preset) return null;
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        Colors.isDark
          ? { backgroundColor: Colors.bg, backgroundImage: preset.dark }
          : { backgroundColor: preset.color, backgroundImage: preset.image },
        style,
      ]}
    >
      <PresetMotif id={preset.id} />
    </View>
  );
}

/**
 * Petits motifs dessinés des fonds, mêmes formes et mêmes teintes que sur le
 * site (frontend-web/lib/wallpapers.ts) : cœurs et étoiles, vagues, pois, feuilles.
 */
const MOTIFS: Record<string, { w: number; h: number; light: [string, number]; dark: [string, number] }> = {
  cocoon: { w: 96, h: 96, light: ['#C2410C', 0.07], dark: ['#F4B183', 0.06] },
  dunes: { w: 120, h: 60, light: ['#B45309', 0.08], dark: ['#E8B57A', 0.07] },
  linen: { w: 22, h: 22, light: ['#92400E', 0.1], dark: ['#E8C9A8', 0.1] },
  garden: { w: 96, h: 96, light: ['#15803D', 0.07], dark: ['#86C79A', 0.07] },
};

function PresetMotif({ id }: { id: string }) {
  const motif = MOTIFS[id];
  if (!motif) return null;
  const [color, op] = Colors.isDark ? motif.dark : motif.light;
  const shapes =
    id === 'cocoon' ? (
      <G fill={color} fillOpacity={op}>
        <Path d="M24 34c-6-5-11-8-11-13a5 5 0 0 1 11-2 5 5 0 0 1 11 2c0 5-5 8-11 13z" />
        <Path d="M72 62l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" />
        <Circle cx={78} cy={20} r={2.5} />
        <Circle cx={20} cy={80} r={2} />
      </G>
    ) : id === 'dunes' ? (
      <G fill="none" stroke={color} strokeOpacity={op} strokeWidth={1.6} strokeLinecap="round">
        <Path d="M0 20c20-10 40-10 60 0s40 10 60 0" />
        <Path d="M0 50c20-10 40-10 60 0s40 10 60 0" />
      </G>
    ) : id === 'linen' ? (
      <Circle cx={11} cy={11} r={1.3} fill={color} fillOpacity={op} />
    ) : (
      <G fill={color} fillOpacity={op}>
        <Path d="M18 34c0-14 10-22 22-22 0 14-10 22-22 22z" />
        <Path d="M80 84c0-12-8-19-18-19 0 12 8 19 18 19z" />
      </G>
    );
  return (
    <Svg style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern id={`wp-${id}`} width={motif.w} height={motif.h} patternUnits="userSpaceOnUse">
          {shapes}
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#wp-${id})`} />
    </Svg>
  );
}

export interface ConvTheme {
  /** Couleur principale de la conversation (boutons, micro, vocaux…). */
  accent: string;
  /** Deuxième couleur du dégradé des bulles. */
  accent2: string;
  /** Fond des bulles envoyées (dégradé). */
  bubbleImage: string;
  /** Teinte claire de l'accent (citations, réactions). */
  soft: string;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}


function softOf(hex: string) {
  const rgb = hexToRgb(hex);
  return rgb ? `rgba(${rgb.join(', ')}, 0.12)` : Colors.primarySoft;
}

/** Paire de couleurs de la conversation (couleur de Saturn si aucune n'est choisie). */
export function makeConvTheme(bubble: string | null | undefined): ConvTheme {
  const [c1, c2] = (bubble ?? '').split('|');
  const custom = !!(c1 && c2);
  const accent = custom ? readable(c1, 4.5) : Colors.primary;
  // Dégradé d'une seule teinte : la couleur choisie puis une nuance plus foncée
  const accent2 = custom ? readable(c1, 7) : Colors.secondary;
  return {
    accent,
    accent2,
    bubbleImage: `linear-gradient(135deg, ${accent}, ${accent2})`,
    soft: softOf(accent),
  };
}

const ConvThemeContext = createContext<ConvTheme | null>(null);

/** Donne la couleur choisie à tout ce qui est dans la conversation. */
export function ConvThemeProvider({ bubble, children }: { bubble: string | null | undefined; children: ReactNode }) {
  const theme = useMemo(() => makeConvTheme(bubble), [bubble]);
  return <ConvThemeContext.Provider value={theme}>{children}</ConvThemeContext.Provider>;
}

export function useConvTheme() {
  // Hors d'une conversation : couleur d'accent du thème en cours
  return useContext(ConvThemeContext) ?? makeConvTheme(undefined);
}
