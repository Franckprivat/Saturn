import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import { SitePage } from '@/components/landing/SitePage';
import { RichText, plainText } from '@/components/landing/RichText';
import { JsonLd } from '@/components/seo/JsonLd';
import { POSTS, findPost } from '@/lib/blog';
import { BLOG_COVERS } from '@/lib/blogCovers';
import { articleSchema, breadcrumbSchema, faqSchema } from '@/lib/seo/schema';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = findPost(slug);
  if (!post) return {};
  const title = `${post.seoTitle} · Saturn`;
  return {
    title,
    description: post.excerpt,
    keywords: post.keywords,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: post.title, description: post.excerpt, siteName: 'Saturn', type: 'article', locale: 'fr_FR',
      url: `/blog/${post.slug}`, publishedTime: post.date,
    },
    twitter: { card: 'summary_large_image', title: post.title, description: post.excerpt },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = findPost(slug);
  if (!post) notFound();
  const related = POSTS.filter((p) => p.slug !== post.slug).slice(0, 3);
  const path = `/blog/${post.slug}`;

  return (
    <SitePage>
      <JsonLd
        data={[
          articleSchema({ path, title: post.title, description: post.excerpt, date: post.date, keywords: post.keywords }),
          breadcrumbSchema([['Accueil', '/'], ['Blog', '/blog'], [post.title, path]]),
          ...(post.faq?.length ? [faqSchema(post.faq)] : []),
        ]}
      />
      <article className="max-w-3xl mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-16">
        <nav aria-label="Fil d’Ariane">
          <Link href="/blog" className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#6B655C] hover:text-[#2B2A27]">
            <ArrowLeft size={18} aria-hidden /> Tous les articles
          </Link>
        </nav>
        <p className="mt-10 text-sm font-bold uppercase tracking-wider text-[#9D5A14]">{post.category}</p>
        <h1 className="mt-3 font-display text-[1.6rem] sm:text-5xl font-semibold leading-[1.1] tracking-tight">{post.title}</h1>
        <p className="mt-5 text-lg sm:text-xl text-[#6B655C] leading-relaxed">{post.excerpt}</p>
        <p className="mt-5 flex items-center gap-2 text-sm text-[#716B62]">
          <time dateTime={post.date}>{post.dateLabel}</time>
          <span aria-hidden>·</span>
          <Clock size={14} aria-hidden /> {post.readingMinutes} min de lecture
        </p>

        <figure className="mt-10 rounded-[1.5rem] bg-[#F3E6D6] p-4 sm:p-6">
          <Image src={BLOG_COVERS[post.cover]} alt={post.coverAlt} priority unoptimized className="w-full h-auto rounded-xl shadow-[0_16px_40px_rgba(60,52,40,0.16)]" />
        </figure>

        <div className="mt-10 space-y-6 text-[18px] leading-relaxed text-[#4A453E]">
          {post.body.map((b, i) => {
            if (b.type === 'h2')
              return (
                <h2 key={i} className="pt-4 font-display text-2xl sm:text-[1.75rem] font-semibold text-[#2B2A27]">
                  {b.text}
                </h2>
              );
            if (b.type === 'ul')
              return (
                <ul key={i} className="list-disc pl-6 space-y-3 marker:text-[#9D5A14]">
                  {b.items.map((it) => (
                    <li key={it}><RichText text={it} /></li>
                  ))}
                </ul>
              );
            return <p key={i}><RichText text={b.text} /></p>;
          })}
        </div>

        {post.faq?.length ? (
          <section aria-labelledby="faq-titre" className="mt-14">
            <h2 id="faq-titre" className="font-display text-2xl sm:text-[1.75rem] font-semibold">Questions fréquentes</h2>
            <div className="mt-6 divide-y divide-[rgba(60,52,40,0.12)] border-y border-[rgba(60,52,40,0.12)]">
              {post.faq.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-4 font-semibold text-[17px] text-[#2B2A27]">
                    {f.q}
                    <span aria-hidden className="text-[#9D5A14] text-2xl leading-none transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-[17px] leading-relaxed text-[#4A453E]">{plainText(f.a)}</p>
                </details>
              ))}
            </div>
          </section>
        ) : null}

        <div className="mt-14 rounded-[1.5rem] bg-[#2B2A27] text-white p-7 sm:p-10">
          <p className="font-display text-2xl sm:text-3xl font-semibold leading-tight">Essayez Saturn dès maintenant</p>
          <p className="mt-3 text-white/80 text-[17px]">Discussions, groupes, communautés et appels, sur le web et sur mobile.</p>
          <Link href="/signup" className="landing-pill landing-pill-light mt-6">
            Créer un compte <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
      </article>

      {related.length > 0 && (
        <section aria-labelledby="a-lire" className="max-w-7xl mx-auto px-5 sm:px-8 pb-20 lg:pb-28">
          <h2 id="a-lire" className="font-display text-2xl sm:text-3xl font-semibold">À lire aussi</h2>
          <ul className="mt-8 grid gap-6 md:grid-cols-3">
            {related.map((p) => (
              <li key={p.slug}>
                <Link href={`/blog/${p.slug}`} className="group block h-full rounded-[1.5rem] bg-white border border-[rgba(60,52,40,0.10)] p-6 hover:shadow-[0_16px_40px_rgba(60,52,40,0.10)] transition-shadow">
                  <p className="text-sm font-bold text-[#9D5A14]">{p.category}</p>
                  <h3 className="mt-2 font-display text-lg font-semibold leading-snug group-hover:text-[#7A4410] transition-colors">{p.title}</h3>
                  <span className="mt-4 inline-flex items-center gap-1.5 font-semibold text-[15px]">
                    Lire l’article <ArrowRight size={16} aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </SitePage>
  );
}
