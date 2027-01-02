import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Lightbulb } from 'lucide-react';
import { HelpShell } from '@/components/help/HelpShell';
import { ArticleList } from '@/components/help/HelpBlocks';
import { ArticleFeedback, ArticleSteps, CopyLinkButton } from '@/components/help/HelpArticleParts';
import { HELP_ARTICLES, articlesOf, findArticle, topicOf } from '@/lib/help';
import { JsonLd } from '@/components/seo/JsonLd';
import { breadcrumbSchema } from '@/lib/seo/schema';
import { plainText } from '@/components/landing/RichText';
import { absoluteUrl } from '@/lib/seo/site';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = findArticle(slug);
  return article
    ? {
        title: `${article.title} · Saturn Help Center`,
        description: article.summary,
        alternates: { canonical: `/aide/${article.slug}` },
        openGraph: { title: article.title, description: article.summary, siteName: 'Saturn', type: 'article' },
        twitter: { card: 'summary_large_image', title: article.title, description: article.summary },
      }
    : { title: 'Saturn Help Center' };
}

export default async function HelpArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) notFound();
  const topic = topicOf(article.topic);
  const related = articlesOf(article.topic).filter((a) => a.slug !== article.slug);

  return (
    <HelpShell>
      <JsonLd
        data={[
          breadcrumbSchema([['Help Center', '/aide'], [topic.title, `/aide/rubrique/${topic.id}`], [article.title, `/aide/${article.slug}`]]),
          {
            '@context': 'https://schema.org',
            '@type': 'HowTo',
            name: article.title,
            description: article.summary,
            inLanguage: 'fr-FR',
            url: absoluteUrl(`/aide/${article.slug}`),
            step: article.web.map((t, i) => ({ '@type': 'HowToStep', position: i + 1, text: plainText(t) })),
          },
        ]}
      />
      <article className="max-w-3xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
        <div className="breadcrumbs text-[14px] text-[#6B655C] p-0">
          <ul>
            <li><Link href="/aide">Help Center</Link></li>
            <li><Link href={`/aide/rubrique/${topic.id}`}>{topic.title}</Link></li>
          </ul>
        </div>

        <header className="mt-5 flex flex-col sm:flex-row sm:items-start gap-4 sm:justify-between">
          <h1 className="font-display text-[1.9rem] sm:text-4xl font-semibold leading-tight">{article.title}</h1>
          <CopyLinkButton />
        </header>
        <p className="mt-4 text-[17px] leading-relaxed text-[#5A544B]">{article.summary}</p>

        <div className="mt-8">
          <ArticleSteps web={article.web} mobile={article.mobile} />
        </div>

        {article.tip && (
          <div className="mt-9 flex items-start gap-4 rounded-2xl bg-[#FDF5E9] border border-[#F0DDBF] px-5 py-4">
            <span className="w-9 h-9 rounded-full bg-white text-[#9D5A14] flex items-center justify-center shrink-0 shadow-sm">
              <Lightbulb size={18} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <div>
              <p className="font-display font-semibold text-[15px] text-[#8A5A26]">Bon à savoir</p>
              <p className="mt-0.5 text-[15.5px] leading-relaxed text-[#4A453E]">{article.tip}</p>
            </div>
          </div>
        )}

        {article.action && (
          <Link href={article.action.href} prefetch={false} className="btn btn-primary rounded-full px-6 mt-8">
            {article.action.label}
            <ArrowRight size={17} />
          </Link>
        )}

        <ArticleFeedback key={article.slug} />

        {related.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-xl font-semibold mb-4">Dans la même rubrique</h2>
            <ArticleList articles={related} />
          </section>
        )}
      </article>
    </HelpShell>
  );
}
