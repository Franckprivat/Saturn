import { OG_CONTENT_TYPE, OG_SIZE, ogAlt, pageOgImage } from '@/lib/og/image';

// Image d'aperçu affichée quand on partage le lien de cette page
export const alt = ogAlt('forgotPassword');
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return pageOgImage('forgotPassword');
}
