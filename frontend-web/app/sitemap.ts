import type { MetadataRoute } from 'next';
import { POSTS } from '@/lib/blog';
import { HELP_ARTICLES, HELP_TOPICS } from '@/lib/help';
import { absoluteUrl } from '@/lib/seo/site';

/** Plan du site (/sitemap.xml) : uniquement les pages publiques. */
export default function sitemap(): MetadataRoute.Sitemap {
  const latestPost = POSTS.map((p) => p.date).sort().at(-1);
  const page = (path: string, priority: number, changeFrequency: 'weekly' | 'monthly' | 'yearly', lastModified?: string) => ({
    url: absoluteUrl(path),
    priority,
    changeFrequency,
    ...(lastModified ? { lastModified } : {}),
  });

  return [
    page('/', 1, 'weekly'),
    page('/fonctionnalites', 0.9, 'monthly'),
    page('/signup', 0.8, 'yearly'),
    page('/blog', 0.8, 'weekly', latestPost),
    ...POSTS.map((p) => page(`/blog/${p.slug}`, 0.7, 'monthly', p.date)),
    page('/nouveautes', 0.6, 'weekly'),
    page('/aide', 0.6, 'monthly'),
    ...HELP_TOPICS.map((t) => page(`/aide/rubrique/${t.id}`, 0.5, 'monthly')),
    ...HELP_ARTICLES.map((a) => page(`/aide/${a.slug}`, 0.5, 'monthly')),
    page('/login', 0.3, 'yearly'),
    page('/legal/conditions', 0.2, 'yearly'),
    page('/legal/confidentialite', 0.2, 'yearly'),
    page('/legal/cookies', 0.2, 'yearly'),
  ];
}
