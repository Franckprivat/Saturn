import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Clock } from 'lucide-react';
import { pageMetadata } from '@/lib/og/pages';
import { SitePage, PageHero } from '@/components/landing/SitePage';
import { POSTS } from '@/lib/blog';
import { BLOG_COVERS } from '@/lib/blogCovers';
import { JsonLd } from '@/components/seo/JsonLd';
import { breadcrumbSchema } from '@/lib/seo/schema';
import { absoluteUrl } from '@/lib/seo/site';

export const metadata: Metadata = pageMetadata('blog');

export default function BlogPage() {
  const [featured, ...rest] = POSTS;
  return (
    <SitePage>
      <JsonLd
        data={[
          breadcrumbSchema([['Accueil', '/'], ['Blog', '/blog']]),
          {
            '@context': 'https://schema.org',
            '@type': 'Blog',
            name: 'Le blog de Saturn',
            url: absoluteUrl('/blog'),
            inLanguage: 'fr-FR',
            blogPost: POSTS.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: absoluteUrl(`/blog/${p.slug}`), datePublished: p.date })),
          },
        ]}
      />
      <PageHero
        eyebrow="Blog"
        title="Mieux communiquer, ensemble"
        text="La vision de Saturn, ses nouveautés et des guides pour faire vivre vos groupes et vos communautés."
      />

      <div className="max-w-7xl mx-auto px-5 sm:px-8 pb-20 lg:pb-28">
        {/* Article à la une */}
        <Link
          href={`/blog/${featured.slug}`}
          className="group grid lg:grid-cols-2 rounded-[2rem] overflow-hidden bg-white border border-[rgba(60,52,40,0.10)] hover:shadow-[0_20px_50px_rgba(60,52,40,0.12)] transition-shadow"
        >
          <div className="bg-[#F3E6D6] p-5 sm:p-8 flex items-center">
            <Image src={BLOG_COVERS[featured.cover]} alt={featured.coverAlt} priority unoptimized className="w-full h-auto rounded-xl shadow-[0_16px_40px_rgba(60,52,40,0.16)]" />
          </div>
          <div className="p-5 sm:p-10 lg:p-12 flex flex-col justify-center">
            <p className="text-sm font-bold text-[#9D5A14]">{featured.category}</p>
            <h2 className="mt-3 font-display text-[1.3rem] sm:text-4xl font-semibold leading-tight group-hover:text-[#7A4410] transition-colors">
              {featured.title}
            </h2>
            <p className="mt-4 text-lg text-[#6B655C] leading-relaxed">{featured.excerpt}</p>
            <p className="mt-6 flex items-center gap-2 text-sm text-[#716B62]">
              <time dateTime={featured.date}>{featured.dateLabel}</time>
              <span aria-hidden>·</span>
              <Clock size={14} aria-hidden /> {featured.readingMinutes} min de lecture
            </p>
          </div>
        </Link>

        {rest.length > 0 && (
          <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {rest.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/blog/${p.slug}`}
                  className="group h-full rounded-[1.5rem] overflow-hidden bg-white border border-[rgba(60,52,40,0.10)] flex flex-col hover:shadow-[0_16px_40px_rgba(60,52,40,0.10)] transition-shadow"
                >
                  <div className="bg-[#F3E6D6] px-5 pt-5 h-44 overflow-hidden">
                    <Image src={BLOG_COVERS[p.cover]} alt={p.coverAlt} unoptimized className="w-full h-auto rounded-t-lg shadow-[0_10px_30px_rgba(60,52,40,0.14)]" />
                  </div>
                  <div className="p-6 flex flex-col flex-1">
                    <p className="text-sm font-bold text-[#9D5A14]">{p.category}</p>
                    <h2 className="mt-2 font-display text-xl font-semibold leading-snug group-hover:text-[#7A4410] transition-colors">
                      {p.title}
                    </h2>
                    <p className="mt-3 text-[15px] text-[#6B655C] leading-relaxed flex-1">{p.excerpt}</p>
                    <span className="mt-5 inline-flex items-center gap-1.5 font-semibold">
                      Lire l’article <ArrowRight size={16} aria-hidden />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SitePage>
  );
}
