import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/seo/site';

// Espaces privés de l'application : rien à indexer
const PRIVATE = ['/chat', '/friends', '/communities', '/calls', '/profile', '/moderation', '/u/', '/join/', '/reset-password', '/api/'];

// Assistants IA et moteurs de réponse autorisés à lire les pages publiques (GEO)
const AI_CRAWLERS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User',
  'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'CCBot',
];

/** /robots.txt */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE },
      { userAgent: AI_CRAWLERS, allow: '/', disallow: PRIVATE },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
    host: absoluteUrl('/'),
  };
}
