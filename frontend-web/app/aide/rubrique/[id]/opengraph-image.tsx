import { HELP_TOPICS } from '@/lib/help';
import { OG_CONTENT_TYPE, OG_SIZE, ogImage, pageOgImage } from '@/lib/og/image';

// Image d'aperçu d'une rubrique d'aide : son titre en grand
export const alt = 'Rubrique du Help Center · Saturn';
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return HELP_TOPICS.map((t) => ({ id: t.id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const topic = HELP_TOPICS.find((t) => t.id === id);
  return topic ? ogImage({ eyebrow: 'Help Center', headline: topic.title }) : pageOgImage('help');
}
