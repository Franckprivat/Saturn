/**
 * Options du profil, reprises du site (frontend-web/app/profile/page.tsx) pour
 * que les deux applis enregistrent exactement les mêmes valeurs.
 */

/** Couleurs d'avatar : le site stocke ces classes Tailwind, le mobile en lit les deux couleurs. */
export const AVATAR_COLORS = [
  'from-[#2563EB] to-[#60A5FA]',
  'from-[#2563EB] to-[#2563EB]',
  'from-[#0EA5E9] to-[#6366F1]',
  'from-[#10B981] to-[#0EA5E9]',
  'from-[#F59E0B] to-[#EF4444]',
  'from-[#EF4444] to-[#EC4899]',
  'from-[#8B5CF6] to-[#06B6D4]',
  'from-[#F97316] to-[#EAB308]',
];

export const DICEBEAR_STYLES = [
  { key: 'adventurer', label: 'Aventurier' },
  { key: 'avataaars', label: 'Avataaars' },
  { key: 'big-smile', label: 'Sourire' },
  { key: 'bottts', label: 'Robots' },
  { key: 'croodles', label: 'Croodles' },
  { key: 'fun-emoji', label: 'Emoji' },
  { key: 'lorelei', label: 'Lorelei' },
  { key: 'micah', label: 'Micah' },
  { key: 'miniavs', label: 'Mini' },
  { key: 'notionists', label: 'Notion' },
  { key: 'open-peeps', label: 'Peeps' },
  { key: 'personas', label: 'Personas' },
  { key: 'pixel-art', label: 'Pixel' },
  { key: 'thumbs', label: 'Thumbs' },
  { key: 'big-ears', label: 'Big Ears' },
  { key: 'dylan', label: 'Dylan' },
];

export function dicebearUrl(style: string, seed: string) {
  return `https://api.dicebear.com/9.x/${style}/svg?seed=${encodeURIComponent(seed)}&backgroundColor=transparent`;
}

export function isDicebear(url: string | null | undefined) {
  return !!url && url.includes('api.dicebear.com');
}

export function makeSeeds(count = 11) {
  return Array.from({ length: count }, () => Math.random().toString(36).slice(2, 10));
}

export const SOCIAL_FIELDS = [
  { key: 'github', label: 'GitHub', placeholder: 'https://github.com/username' },
  { key: 'twitter', label: 'X / Twitter', placeholder: 'https://x.com/username' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/username' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/username' },
  { key: 'website', label: 'Site web', placeholder: 'https://monsite.com' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@channel' },
] as const;

/** « décembre 2026 » */
export function memberSince(createdAt: string | undefined) {
  if (!createdAt) return '—';
  return new Date(createdAt).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}
