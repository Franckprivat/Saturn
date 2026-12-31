import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeName = 'saturn' | 'amber' | 'dark' | 'light' | 'solarized' | 'midnight' | 'forest';
export type AccentColor = 'saturn' | 'amber' | 'clay' | 'purple' | 'blue' | 'green' | 'red' | 'orange' | 'pink';

export interface ThemePalette {
  label: string;
  isDark: boolean;
  bg: string;          // --sat-void / --sat-main (fond app)
  sidebar: string;     // --sat-sidebar
  panel: string;       // --sat-panel
  surface: string;     // --sat-surface (cartes)
  hover: string;       // --sat-hover
  active: string;      // --sat-active
  glass: string;       // --sat-glass
  glassBorder: string; // --sat-glass-border
  border: string;      // --sat-border
  border2: string;     // --sat-border-2
  text: string;        // --sat-text
  muted: string;       // --sat-muted
  faint: string;       // --sat-faint
}

/**
 * « saturn » est le thème de base : ses couleurs viennent du thème daisyUI
 * défini dans app/globals.css. Les valeurs ci-dessous ne servent qu'à
 * l'aperçu du profil ; apply() retire les variables en ligne pour laisser
 * la feuille de style s'appliquer.
 */
export const DEFAULT_THEME: ThemeName = 'saturn';
export const DEFAULT_ACCENT: AccentColor = 'saturn';

export const THEMES: Record<ThemeName, ThemePalette> = {
  saturn: {
    label: 'Saturn', isDark: false,
    bg: '#F4F5FA', sidebar: '#EEF0F7', panel: '#FFFFFF', surface: '#FFFFFF',
    hover: '#EDEEF6', active: '#E6E8F2',
    glass: 'rgba(255,255,255,0.88)', glassBorder: 'rgba(79,91,213,0.12)',
    border: 'rgba(28,30,46,0.10)', border2: 'rgba(28,30,46,0.16)',
    text: '#1C1E2E', muted: '#656671', faint: '#92939B',
  },
  amber: {
    label: 'Amber', isDark: false,
    bg: '#F5F4EE', sidebar: '#EFEDE4', panel: '#FBFAF7', surface: '#FBFAF7',
    hover: '#EDEBE2', active: '#E4E1D6',
    glass: 'rgba(245,244,238,0.85)', glassBorder: 'rgba(120,90,60,0.14)',
    border: 'rgba(60,52,40,0.10)', border2: 'rgba(60,52,40,0.16)',
    text: '#2B2A27', muted: '#6B655C', faint: '#9C968B',
  },
  light: {
    label: 'Light', isDark: false,
    bg: '#F8FAFC', sidebar: '#FFFFFF', panel: '#FFFFFF', surface: '#FFFFFF',
    hover: '#F1F5F9', active: '#E2E8F0',
    glass: 'rgba(255,255,255,0.88)', glassBorder: 'rgba(37,99,235,0.12)',
    border: 'rgba(30,41,59,0.08)', border2: 'rgba(30,41,59,0.14)',
    text: '#1E293B', muted: '#64748B', faint: '#94A3B8',
  },
  dark: {
    label: 'Dark', isDark: true,
    bg: '#0B0F19', sidebar: '#0F1623', panel: '#131C2B', surface: '#131C2B',
    hover: '#1C2638', active: '#243044',
    glass: 'rgba(19,28,43,0.85)', glassBorder: 'rgba(255,255,255,0.08)',
    border: 'rgba(255,255,255,0.07)', border2: 'rgba(255,255,255,0.12)',
    text: '#E8EDF5', muted: '#94A3B8', faint: '#64748B',
  },
  midnight: {
    label: 'Midnight', isDark: true,
    bg: '#0B0A1A', sidebar: '#110F26', panel: '#161334', surface: '#161334',
    hover: '#1F1A45', active: '#2A2356',
    glass: 'rgba(22,19,52,0.85)', glassBorder: 'rgba(124,58,237,0.18)',
    border: 'rgba(150,130,255,0.10)', border2: 'rgba(150,130,255,0.18)',
    text: '#EAE6FF', muted: '#A99FD6', faint: '#6E649E',
  },
  solarized: {
    label: 'Solarized', isDark: true,
    bg: '#002029', sidebar: '#002B36', panel: '#073642', surface: '#073642',
    hover: '#0A4351', active: '#0E5160',
    glass: 'rgba(7,54,66,0.85)', glassBorder: 'rgba(147,161,161,0.18)',
    border: 'rgba(147,161,161,0.12)', border2: 'rgba(147,161,161,0.20)',
    text: '#FDF6E3', muted: '#93A1A1', faint: '#657B83',
  },
  forest: {
    label: 'Forest', isDark: true,
    bg: '#0A1A0A', sidebar: '#0D1F0D', panel: '#142114', surface: '#142114',
    hover: '#1B2E1B', active: '#233B23',
    glass: 'rgba(20,33,20,0.85)', glassBorder: 'rgba(80,160,80,0.18)',
    border: 'rgba(80,160,80,0.12)', border2: 'rgba(80,160,80,0.20)',
    text: '#E8F5E8', muted: '#8FB98F', faint: '#5E835E',
  },
};

export interface AccentPalette {
  label: string;
  primary: string;
  secondary: string;
  hex: string;
  glow: string;
}

export const ACCENTS: Record<AccentColor, AccentPalette> = {
  saturn: { label: 'Saturne', primary: '#4F5BD5', secondary: '#6C5FDB', hex: '#4F5BD5', glow: 'rgba(79,91,213,0.22)' },
  amber:  { label: 'Ambre',  primary: '#C17629', secondary: '#D48E45', hex: '#C17629', glow: 'rgba(193,118,41,0.22)' },
  clay:   { label: 'Argile', primary: '#C96442', secondary: '#DA8A6A', hex: '#C96442', glow: 'rgba(201,100,66,0.22)' },
  blue:   { label: 'Bleu',   primary: '#2563EB', secondary: '#60A5FA', hex: '#2563EB', glow: 'rgba(37,99,235,0.22)' },
  purple: { label: 'Violet', primary: '#7C3AED', secondary: '#A78BFA', hex: '#7C3AED', glow: 'rgba(124,58,237,0.22)' },
  green:  { label: 'Vert',   primary: '#10B981', secondary: '#34D399', hex: '#10B981', glow: 'rgba(16,185,129,0.22)' },
  red:    { label: 'Rouge',  primary: '#EF4444', secondary: '#F97316', hex: '#EF4444', glow: 'rgba(239,68,68,0.22)' },
  orange: { label: 'Orange', primary: '#F97316', secondary: '#EAB308', hex: '#F97316', glow: 'rgba(249,115,22,0.22)' },
  pink:   { label: 'Rose',   primary: '#EC4899', secondary: '#F43F5E', hex: '#EC4899', glow: 'rgba(236,72,153,0.22)' },
};

interface ThemeState {
  theme: ThemeName;
  accent: AccentColor;
  setTheme: (t: ThemeName) => void;
  setAccent: (a: AccentColor) => void;
  apply: () => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: DEFAULT_THEME,
      accent: DEFAULT_ACCENT,
      setTheme: (theme) => { set({ theme }); get().apply(); },
      setAccent: (accent) => { set({ accent }); get().apply(); },
      apply: () => {
        if (typeof document === 'undefined') return;
        const { theme, accent } = get();
        const t = THEMES[theme] ?? THEMES[DEFAULT_THEME];
        const a = ACCENTS[accent] ?? ACCENTS[DEFAULT_ACCENT];
        const r = document.documentElement.style;

        // Surfaces & texte (variables réellement utilisées par l'app),
        // avec les alias legacy (--bg, --text, …)
        const surfaces: [string, string][] = [
          ['--sat-void', t.bg], ['--sat-main', t.bg], ['--sat-sidebar', t.sidebar],
          ['--sat-panel', t.panel], ['--sat-surface', t.surface], ['--sat-hover', t.hover],
          ['--sat-active', t.active], ['--sat-glass', t.glass], ['--sat-glass-border', t.glassBorder],
          ['--sat-border', t.border], ['--sat-border-2', t.border2], ['--sat-text', t.text],
          ['--sat-muted', t.muted], ['--sat-faint', t.faint],
          ['--bg', t.bg], ['--surface', t.surface], ['--border', t.border],
          ['--text', t.text], ['--muted', t.muted],
          // Logo adaptatif : /logo.png est BLANC, invert(1) le rend noir sur les thèmes clairs
          ['--logo-invert', t.isDark ? '0' : '1'],
        ];
        const accents: [string, string][] = [
          ['--sat-accent', a.primary], ['--sat-accent2', a.secondary], ['--sat-accent3', a.secondary],
          ['--sat-accent-glow', a.glow], ['--accent', a.primary], ['--accent2', a.secondary],
          ['--accent-hex', a.hex],
        ];

        // Thème et accent de base : on laisse la feuille de style (daisyUI) décider
        for (const [k, val] of surfaces) {
          if (theme === DEFAULT_THEME) r.removeProperty(k); else r.setProperty(k, val);
        }
        for (const [k, val] of accents) {
          if (accent === DEFAULT_ACCENT) r.removeProperty(k); else r.setProperty(k, val);
        }

        // Schéma natif (scrollbars, inputs, color-scheme)
        r.colorScheme = t.isDark ? 'dark' : 'light';
      },
    }),
    {
      name: 'saturn-theme',
      // v2 : passage au thème de base « saturn » pour tout le monde
      version: 2,
      migrate: () => ({ theme: DEFAULT_THEME, accent: DEFAULT_ACCENT }),
    },
  ),
);
