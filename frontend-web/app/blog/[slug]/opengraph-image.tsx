import { POSTS, findPost } from '@/lib/blog';
import { OG_CONTENT_TYPE, OG_SIZE, ogImage, pageOgImage } from '@/lib/og/image';

// Image d'aperçu d'un article du blog : son titre en grand
export const alt = 'Article du blog · Saturn';
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return POSTS.map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const post = findPost((await params).slug);
  return post ? ogImage({ eyebrow: 'Blog', headline: post.title, text: post.excerpt }) : pageOgImage('blog');
}
