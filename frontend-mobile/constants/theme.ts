import { Appearance, Platform, StyleSheet } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Thèmes et couleurs d'accent : mêmes valeurs que le site. Chaque accent est
 * assez foncé pour qu'un texte blanc posé dessus reste lisible (≥ 4,5:1), et
 * sa seconde couleur est une nuance plus foncée de la même teinte (dégradés
 * d'une seule couleur).
 * (frontend-web/store/themeStore.ts). « Automatique » suit le réglage clair
 * ou sombre du téléphone (Amber le jour, Dark la nuit).
 */
export type ThemeName = 'amber' | 'light' | 'dark' | 'midnight' | 'solarized' | 'forest';
export type ThemeChoice = ThemeName | 'system';
export type AccentName = 'clay' | 'amber' | 'blue' | 'purple' | 'green' | 'red' | 'orange' | 'pink';

interface ThemePalette {
  label: string;
  isDark: boolean;
  bg: string;
  sidebar: string;
  surface: string;
  hover: string;
  active: string;
  border: string;
  border2: string;
  text: string;
  muted: string;
  faint: string;
  /** Fond translucide des barres posées sur le fil (composer). */
  glass: string;
  /** Voile derrière les fenêtres et feuilles du bas. */
  scrim: string;
}

export const THEMES: Record<ThemeName, ThemePalette> = {
  amber: {
    label: 'Amber', isDark: false,
    bg: '#F5F4EE', sidebar: '#EFEDE4', surface: '#FBFAF7', hover: '#EDEBE2', active: '#E9E6DC',
    border: 'rgba(60, 52, 40, 0.10)', border2: 'rgba(60, 52, 40, 0.16)',
    text: '#2B2A27', muted: '#6B655C', faint: '#716B62',
    glass: 'rgba(251, 250, 247, 0.94)', scrim: 'rgba(43, 42, 39, 0.32)',
  },
  light: {
    label: 'Clair', isDark: false,
    bg: '#F8FAFC', sidebar: '#FFFFFF', surface: '#FFFFFF', hover: '#F1F5F9', active: '#E2E8F0',
    border: 'rgba(30, 41, 59, 0.08)', border2: 'rgba(30, 41, 59, 0.14)',
    text: '#1E293B', muted: '#5B6678', faint: '#64748B',
    glass: 'rgba(255, 255, 255, 0.94)', scrim: 'rgba(15, 23, 42, 0.32)',
  },
  dark: {
    label: 'Sombre', isDark: true,
    bg: '#0B0F19', sidebar: '#0F1623', surface: '#172235', hover: '#1C2638', active: '#243044',
    border: 'rgba(255, 255, 255, 0.08)', border2: 'rgba(255, 255, 255, 0.14)',
    text: '#E8EDF5', muted: '#94A3B8', faint: '#8F9CB1',
    glass: 'rgba(15, 22, 35, 0.94)', scrim: 'rgba(0, 0, 0, 0.55)',
  },
  midnight: {
    label: 'Minuit', isDark: true,
    bg: '#0B0A1A', sidebar: '#110F26', surface: '#161334', hover: '#1F1A45', active: '#2A2356',
    border: 'rgba(150, 130, 255, 0.10)', border2: 'rgba(150, 130, 255, 0.18)',
    text: '#EAE6FF', muted: '#A99FD6', faint: '#9C93CC',
    glass: 'rgba(17, 15, 38, 0.94)', scrim: 'rgba(0, 0, 0, 0.55)',
  },
  solarized: {
    label: 'Solarized', isDark: true,
    bg: '#002029', sidebar: '#002B36', surface: '#073642', hover: '#0A4351', active: '#0E5160',
    border: 'rgba(147, 161, 161, 0.12)', border2: 'rgba(147, 161, 161, 0.20)',
    text: '#FDF6E3', muted: '#B0BCBC', faint: '#A3B0B0',
    glass: 'rgba(0, 43, 54, 0.94)', scrim: 'rgba(0, 0, 0, 0.55)',
  },
  forest: {
    label: 'Forêt', isDark: true,
    bg: '#0A1A0A', sidebar: '#0D1F0D', surface: '#142114', hover: '#1B2E1B', active: '#233B23',
    border: 'rgba(80, 160, 80, 0.12)', border2: 'rgba(80, 160, 80, 0.20)',
    text: '#E8F5E8', muted: '#8FB98F', faint: '#8AB48A',
    glass: 'rgba(13, 31, 13, 0.94)', scrim: 'rgba(0, 0, 0, 0.55)',
  },
};

export const ACCENTS: Record<AccentName, { label: string; primary: string; secondary: string }> = {
  clay: { label: 'Argile', primary: '#AB4F31', secondary: '#843E26' },
  amber: { label: 'Ambre', primary: '#9D5A14', secondary: '#7A4410' },
  blue: { label: 'Bleu', primary: '#2060EB', secondary: '#1148BF' },
  purple: { label: 'Violet', primary: '#8040EE', secondary: '#6015E1' },
  green: { label: 'Vert', primary: '#0B7A55', secondary: '#085E42' },
  red: { label: 'Rouge', primary: '#D51212', secondary: '#A70E0E' },
  orange: { label: 'Orange', primary: '#B24B05', secondary: '#8A3B04' },
  pink: { label: 'Rose', primary: '#CC156F', secondary: '#9F1157' },
};

export const DEFAULT_THEME: ThemeChoice = 'amber';
export const DEFAULT_ACCENT: AccentName = 'clay';

function mixWithWhite(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount).toString(16).padStart(2, '0');
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`;
}

function softOf(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Thème réellement affiché pour un choix (« Automatique » → réglage du téléphone). */
export function resolveTheme(choice: ThemeChoice): ThemeName {
  if (choice !== 'system') return choice;
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'amber';
}

function buildColors(choice: ThemeChoice, accent: AccentName) {
  const t = THEMES[resolveTheme(choice)] ?? THEMES.amber;
  const a = ACCENTS[accent] ?? ACCENTS.clay;
  return {
    isDark: t.isDark,
    primary: a.primary,
    secondary: a.secondary,
    primarySoft: softOf(a.primary, t.isDark ? 0.2 : 0.12),
    /** Texte couleur accent posé sur le fond (titres, liens, onglet actif) :
     *  l'accent lui-même sur les thèmes clairs, éclairci sur les sombres. */
    primaryText: t.isDark ? mixWithWhite(a.primary, 0.5) : a.primary,
    bg: t.bg,
    sidebar: t.sidebar,
    surface: t.surface,
    hover: t.hover,
    active: t.active,
    border: t.border,
    border2: t.border2,
    text: t.text,
    muted: t.muted,
    faint: t.faint,
    glass: t.glass,
    scrim: t.scrim,
    // Rouge et vert : lisibles en texte sur le fond clair ; versions
    // éclaircies sur les thèmes sombres
    success: t.isDark ? '#5CC79A' : '#0F7A4E',
    error: t.isDark ? '#F2A29B' : '#B3261E',
    online: t.isDark ? '#34D399' : '#0F7A4E',
    /** Fond rouge des actions destructrices (texte blanc dessus) */
    danger: '#B3261E',
    offline: '#94A3B8',
    white: '#FFFFFF',
    /** Bulle des messages envoyés */
    bubbleMine: a.primary,
    bubbleOther: t.isDark ? t.surface : '#FFFFFF',
  };
}

// ── Choix enregistré sur le téléphone ─────────────────────────────────────
// Lu de façon synchrone au démarrage, pour que le premier écran soit déjà
// dans le bon thème (pas de flash clair au lancement en thème sombre).

const THEME_KEY = 'saturn_theme';
const ACCENT_KEY = 'saturn_accent';

function readPref(key: string): string | null {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
    return SecureStore.getItem(key);
  } catch {
    return null;
  }
}

function writePref(key: string, value: string) {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(key, value);
    else void SecureStore.setItemAsync(key, value);
  } catch {
    // Le choix vaut pour cette session même s'il n'a pas pu être enregistré
  }
}

const savedTheme = readPref(THEME_KEY);
const savedAccent = readPref(ACCENT_KEY);

export const themePrefs = {
  theme: (savedTheme && (savedTheme === 'system' || savedTheme in THEMES) ? savedTheme : DEFAULT_THEME) as ThemeChoice,
  accent: (savedAccent && savedAccent in ACCENTS ? savedAccent : DEFAULT_ACCENT) as AccentName,
  /** Augmente à chaque changement : sert de clé pour redessiner l'appli. */
  version: 0,
};

/**
 * Couleurs du thème en cours. L'objet est mis à jour sur place quand le thème
 * change ; les styles faits avec themedStyles() et les écrans redessinés
 * (voir ThemeRoot dans app/_layout.tsx) relisent alors les nouvelles valeurs.
 */
export const Colors = buildColors(themePrefs.theme, themePrefs.accent);

const listeners = new Set<() => void>();

/** Applique et enregistre un thème ou une couleur d'accent. */
export function setThemePrefs(next: { theme?: ThemeChoice; accent?: AccentName }) {
  if (next.theme) {
    themePrefs.theme = next.theme;
    writePref(THEME_KEY, next.theme);
  }
  if (next.accent) {
    themePrefs.accent = next.accent;
    writePref(ACCENT_KEY, next.accent);
  }
  refreshColors();
}

/** Recalcule les couleurs (changement de choix, ou du réglage du téléphone en « Automatique »). */
export function refreshColors() {
  Object.assign(Colors, buildColors(themePrefs.theme, themePrefs.accent));
  themePrefs.version += 1;
  listeners.forEach((l) => l());
}

/** Numéro du thème en cours (pour useSyncExternalStore). */
export const getThemeVersion = () => themePrefs.version;

export function subscribeTheme(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Comme StyleSheet.create, mais les couleurs sont relues quand le thème
 * change : `themedStyles(() => ({ box: { backgroundColor: Colors.surface } }))`.
 */
type StyleSheetInput = Parameters<typeof StyleSheet.create>[0];

export function themedStyles<S extends StyleSheetInput>(factory: () => S & StyleSheetInput): Readonly<S> {
  let cache: Readonly<S> | null = null;
  let cacheVersion = -1;
  const current = (): Readonly<S> => {
    if (!cache || cacheVersion !== themePrefs.version) {
      cache = StyleSheet.create(factory());
      cacheVersion = themePrefs.version;
    }
    return cache;
  };
  return new Proxy({} as Readonly<S>, {
    get: (_t, key) => current()[key as keyof S],
    has: (_t, key) => key in current(),
    ownKeys: () => Reflect.ownKeys(current()),
    getOwnPropertyDescriptor: (_t, key) => {
      const d = Object.getOwnPropertyDescriptor(current(), key);
      return d && { ...d, configurable: true };
    },
  });
}

/**
 * Polices, comme sur le site (frontend-web/app/layout.tsx) : Source Sans 3
 * pour le texte, Montserrat pour les titres. Chaque graisse est une police à
 * part (sur Android, fontWeight ne choisit pas la graisse d'une police
 * chargée) : on utilise fontFamily à la place de fontWeight.
 */
export const Fonts = {
  regular: 'SourceSans3_400Regular',
  medium: 'SourceSans3_500Medium',
  semibold: 'SourceSans3_600SemiBold',
  bold: 'SourceSans3_700Bold',
  italic: 'SourceSans3_400Regular_Italic',
  heading: 'Montserrat_600SemiBold',
  headingBold: 'Montserrat_700Bold',
} as const;

export const Radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 999 };

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
