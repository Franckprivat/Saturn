import type React from 'react';

/**
 * Préférences locales par conversation (façon WhatsApp) :
 * fond d'écran et couleur des bulles propres à UNE conversation.
 *
 * Stockées en localStorage, par utilisateur : elles ne sont visibles que par
 * toi et n'affectent jamais l'autre utilisateur.
 */

export interface ConvPrefs {
  /** Fond d'écran de cette conversation. Absent = hériter du fond global du profil. */
  wallpaper?: string | null;
  /** Couleur des bulles ("hex1|hex2" → dégradé). Absent = accent du thème. */
  bubble?: string;
}

/** Palette de couleurs de conversation (dégradés de bulles). */
export const BUBBLE_COLORS: { id: string; label: string; value: string }[] = [
  { id: 'blue', label: 'Bleu', value: '#2563EB|#60A5FA' },
  { id: 'green', label: 'Vert', value: '#10B981|#34D399' },
  { id: 'purple', label: 'Violet', value: '#7C3AED|#A78BFA' },
  { id: 'pink', label: 'Rose', value: '#EC4899|#F43F5E' },
  { id: 'orange', label: 'Orange', value: '#F97316|#EAB308' },
  { id: 'red', label: 'Rouge', value: '#EF4444|#F97316' },
  { id: 'teal', label: 'Turquoise', value: '#0D9488|#2DD4BF' },
  { id: 'slate', label: 'Ardoise', value: '#475569|#94A3B8' },
];

function key(userId: string, conversationId: string) {
  return `saturn_convprefs_${userId}_${conversationId}`;
}

export function getConvPrefs(userId: string, conversationId: string): ConvPrefs {
  if (typeof window === 'undefined' || !userId || !conversationId) return {};
  try {
    return JSON.parse(localStorage.getItem(key(userId, conversationId)) || '{}');
  } catch {
    return {};
  }
}

export function setConvPrefs(userId: string, conversationId: string, patch: Partial<ConvPrefs>) {
  if (typeof window === 'undefined') return;
  const next: Record<string, unknown> = { ...getConvPrefs(userId, conversationId) };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete next[k];
    else next[k] = v;
  }
  if (Object.keys(next).length === 0) localStorage.removeItem(key(userId, conversationId));
  else localStorage.setItem(key(userId, conversationId), JSON.stringify(next));
}

// ─── Lisibilité ────────────────────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]: [number, number, number]) {
  const lin = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Contraste WCAG entre une couleur et le blanc. */
function contrastWithWhite(rgb: [number, number, number]) {
  return 1.05 / (luminance(rgb) + 0.05);
}

/**
 * Assombrit une couleur juste assez pour que du texte blanc dessus (et la couleur
 * elle-même sur le fond clair de l'appli) atteigne le contraste voulu.
 */
function readable(hex: string, minContrast: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  let [r, g, b] = rgb;
  for (let i = 0; i < 40 && contrastWithWhite([r, g, b]) < minContrast; i++) {
    r *= 0.95; g *= 0.95; b *= 0.95;
  }
  return '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
}

/** Paire de couleurs lisibles pour une valeur "hex1|hex2" (null = couleur du thème). */
export function convAccent(value: string | undefined): { accent: string; accent2: string } | null {
  if (!value) return null;
  const [c1, c2] = value.split('|');
  if (!c1 || !c2) return null;
  return { accent: readable(c1, 4.5), accent2: readable(c2, 2.5) };
}

/**
 * Variables CSS qui font suivre la couleur de la conversation à TOUT ce qui
 * utilise l'accent : bulles, envoi, micro, vocaux, coches, réponses, réactions…
 * À poser sur le conteneur de la conversation ; vide = couleur du thème.
 */
export function convAccentStyle(value: string | undefined): React.CSSProperties {
  const c = convAccent(value);
  if (!c) return {};
  const rgb = hexToRgb(c.accent)!;
  return {
    '--sat-accent': c.accent,
    '--sat-accent2': c.accent2,
    '--sat-accent3': c.accent2,
    '--sat-accent-glow': `rgba(${rgb.join(',')},0.22)`,
    '--accent': c.accent,
    '--accent2': c.accent2,
    '--color-primary': c.accent,
    '--color-secondary': c.accent2,
    '--color-accent': c.accent2,
  } as React.CSSProperties;
}

/** CSS du dégradé de bulle pour une valeur "hex1|hex2" (version lisible). */
export function bubbleGradient(value: string | undefined): string | undefined {
  const c = convAccent(value);
  if (!c) return undefined;
  return `linear-gradient(135deg, ${c.accent}, ${c.accent2})`;
}
