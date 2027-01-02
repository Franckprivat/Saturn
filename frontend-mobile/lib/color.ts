/** Outils de couleur partagés (lisibilité du texte blanc sur une couleur). */

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]: [number, number, number]) {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * Assombrit une couleur juste assez pour que le blanc dessus atteigne le
 * contraste voulu. Même calcul que convAccent() sur le site.
 */
export function readable(hex: string, minContrast: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  let [r, g, b] = rgb;
  for (let i = 0; i < 40 && 1.05 / (luminance([r, g, b]) + 0.05) < minContrast; i++) {
    r *= 0.95;
    g *= 0.95;
    b *= 0.95;
  }
  return '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
}
