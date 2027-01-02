import type { StaticImageData } from 'next/image';
import conversation from '@/public/landing/conversation.jpg';
import groupe from '@/public/landing/groupe.jpg';
import communaute from '@/public/landing/communaute.jpg';
import type { BlogPost } from './blog';

/** Couvertures des articles : de vraies captures de l'application */
export const BLOG_COVERS: Record<BlogPost['cover'], StaticImageData> = { conversation, groupe, communaute };
