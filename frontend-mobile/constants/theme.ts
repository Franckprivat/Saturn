/**
 * Thème de base « saturn », aligné sur le thème daisyUI du site
 * (frontend-web/app/globals.css) : garder les deux fichiers synchronisés.
 */
export const Colors = {
  primary: '#4F5BD5',
  secondary: '#6C5FDB',
  accent: '#E3A33B',
  primarySoft: 'rgba(79, 91, 213, 0.12)',
  primaryBorder: 'rgba(79, 91, 213, 0.30)',
  bg: '#F4F5FA',
  sidebar: '#EEF0F7',
  surface: '#FFFFFF',
  hover: '#EDEEF6',
  active: '#E6E8F2',
  border: 'rgba(28, 30, 46, 0.10)',
  border2: 'rgba(28, 30, 46, 0.16)',
  text: '#1C1E2E',
  muted: '#656671',
  faint: '#92939B',
  success: '#12875A',
  warning: '#F2B33D',
  error: '#D2363C',
  errorBorder: 'rgba(210, 54, 60, 0.30)',
  online: '#12875A',
  offline: '#94A3B8',
  white: '#FFFFFF',
  /** Bulle des messages envoyés */
  bubbleMine: '#4F5BD5',
  bubbleOther: '#FFFFFF',
};

/**
 * Roboto, chargée au démarrage dans app/_layout.tsx. Sur mobile, chaque
 * graisse est une famille à part : components/text.tsx choisit la bonne
 * selon le fontWeight du style.
 */
export const FontFiles = {
  Roboto_400Regular: require('@/assets/fonts/Roboto_400Regular.ttf'),
  Roboto_400Regular_Italic: require('@/assets/fonts/Roboto_400Regular_Italic.ttf'),
  Roboto_500Medium: require('@/assets/fonts/Roboto_500Medium.ttf'),
  Roboto_600SemiBold: require('@/assets/fonts/Roboto_600SemiBold.ttf'),
  Roboto_700Bold: require('@/assets/fonts/Roboto_700Bold.ttf'),
  Roboto_800ExtraBold: require('@/assets/fonts/Roboto_800ExtraBold.ttf'),
};

export const Fonts = {
  regular: 'Roboto_400Regular',
  italic: 'Roboto_400Regular_Italic',
  medium: 'Roboto_500Medium',
  semibold: 'Roboto_600SemiBold',
  bold: 'Roboto_700Bold',
  extrabold: 'Roboto_800ExtraBold',
} as const;

/** Famille Roboto qui correspond à une graisse (et à l'italique). */
export function fontFor(weight?: string | number, style?: string): string {
  if (style === 'italic') return Fonts.italic;
  const w = weight === 'bold' ? 700 : Number(weight) || 400;
  if (w >= 800) return Fonts.extrabold;
  if (w >= 700) return Fonts.bold;
  if (w >= 600) return Fonts.semibold;
  if (w >= 500) return Fonts.medium;
  return Fonts.regular;
}

export const Radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 999 };

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
