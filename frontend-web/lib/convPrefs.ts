import type React from 'react';

/**
 * Couleurs des bulles d'une conversation (lisibilité, variables CSS).
 *
 * Le thème d'une discussion est enregistré sur le serveur (lib/chatThemes.ts).
 * Les fonctions get/setConvPrefs ne servent plus qu'à reprendre l'ancien thème
 * gardé dans ce navigateur, pour l'envoyer une fois au serveur.
 */

export interface ConvPrefs {
  /** Fond d'écran de cette conversation. Absent = hériter du fond global du profil. */
  wallpaper?: string | null;
  /** Couleur des bulles ("hex1|hex2" → dégradé). Absent = accent du thème. */
  bubble?: string;
}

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
export function readable(hex: string, minContrast: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  let [r, g, b] = rgb;
  for (let i = 0; i < 40 && contrastWithWhite([r, g, b]) < minContrast; i++) {
    r *= 0.95; g *= 0.95; b *= 0.95;
  }
  return '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
}

/**
 * Paire de couleurs lisibles pour une valeur "hex1|hex2" (null = couleur du thème).
 * La seconde couleur enregistrée n'est plus utilisée : mélanger deux teintes
 * (rouge → orange, rose → framboise…) donnait des dégradés criards.
 */
export function convAccent(value: string | undefined): { accent: string; accent2: string } | null {
  if (!value) return null;
  const [c1, c2] = value.split('|');
  if (!c1 || !c2) return null;
  // Dégradé d'une seule teinte : la couleur choisie, puis une nuance plus
  // foncée de la même couleur. Le texte blanc reste lisible sur toute la bulle.
  return { accent: readable(c1, 4.5), accent2: readable(c1, 7) };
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
