import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import { SitePage } from '@/components/landing/SitePage';
import { POSTS, findPost } from '@/lib/blog';
import { GITHUB_URL } from '@/components/SiteFooter';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = findPost(slug);
  return post
    ? {
        title: `${post.title} · Blog Saturn`,
        description: post.excerpt,
        openGraph: { title: post.title, description: post.excerpt, siteName: 'Saturn', type: 'article' },
        twitter: { card: 'summary_large_image', title: post.title, description: post.excerpt },
      }
    : {};
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = findPost(slug);
  if (!post) notFound();
  const next = POSTS.find((p) => p.slug !== post.slug);

  return (
    <SitePage>
      <article className="max-w-3xl mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-20">
        <Link href="/blog" className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#6B655C] hover:text-[#2B2A27]">
          <ArrowLeft size={18} aria-hidden /> Tous les articles
        </Link>
        <p className="mt-10 text-sm font-bold uppercase tracking-wider text-[#9D5A14]">{post.category}</p>
        <h1 className="mt-3 font-display text-[1.5rem] sm:text-5xl font-semibold leading-[1.08] tracking-tight">{post.title}</h1>
        <p className="mt-5 flex items-center gap-2 text-sm text-[#716B62]">
          <time dateTime={post.date}>{post.dateLabel}</time>
          <span aria-hidden>·</span>
          <Clock size={14} aria-hidden /> {post.readingMinutes} min de lecture
        </p>

        <div className="mt-10 space-y-6 text-[18px] leading-relaxed text-[#4A453E]">
          {post.body.map((b, i) => {
            if (b.type === 'h2')
              return (
                <h2 key={i} className="pt-4 font-display text-2xl font-semibold text-[#2B2A27]">
                  {b.text}
                </h2>
              );
            if (b.type === 'ul')
              return (
                <ul key={i} className="list-disc pl-6 space-y-2 marker:text-[#9D5A14]">
                  {b.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
              );
            return <p key={i}>{b.text}</p>;
          })}
        </div>

        <div className="mt-14 pt-8 border-t border-[rgba(60,52,40,0.12)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#9D5A14] hover:underline">
            Lire le code sur GitHub
          </a>
          {next && (
            <Link href={`/blog/${next.slug}`} className="group inline-flex items-center gap-2 font-semibold">
              <span className="text-[#6B655C]">Article suivant :</span> {next.title}
              <ArrowRight size={16} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      </article>
    </SitePage>
  );
}
