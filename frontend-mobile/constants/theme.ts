/**
 * Palette Saturn, alignée sur le site (frontend-web/app/globals.css) :
 * papier chaud + argile.
 */
export const Colors = {
  primary: '#C96442',
  secondary: '#DA8A6A',
  primarySoft: 'rgba(201, 100, 66, 0.12)',
  bg: '#F5F4EE',
  sidebar: '#EFEDE4',
  surface: '#FBFAF7',
  hover: '#EDEBE2',
  active: '#E4E1D6',
  border: 'rgba(60, 52, 40, 0.10)',
  border2: 'rgba(60, 52, 40, 0.16)',
  text: '#2B2A27',
  muted: '#6B655C',
  faint: '#9C968B',
  success: '#10B981',
  error: '#EF4444',
  online: '#10B981',
  offline: '#94A3B8',
  white: '#FFFFFF',
  /** Bulle des messages envoyés */
  bubbleMine: '#C96442',
  bubbleOther: '#FFFFFF',
};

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
