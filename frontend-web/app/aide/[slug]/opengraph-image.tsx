import { HELP_ARTICLES, findArticle } from '@/lib/help';
import { OG_CONTENT_TYPE, OG_SIZE, ogImage, pageOgImage } from '@/lib/og/image';

// Image d'aperçu d'un article d'aide : son titre en grand
export const alt = 'Article du Help Center · Saturn';
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ slug: a.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const article = findArticle((await params).slug);
  return article ? ogImage({ eyebrow: 'Help Center', headline: article.title, text: article.summary }) : pageOgImage('help');
}
