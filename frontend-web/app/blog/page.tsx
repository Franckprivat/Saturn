import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Clock, Code2, NotebookPen } from 'lucide-react';
import { SitePage, PageHero } from '@/components/landing/SitePage';
import { POSTS } from '@/lib/blog';
import { GITHUB_URL } from '@/components/SiteFooter';

export const metadata: Metadata = {
  title: 'Blog · Saturn',
  description: 'Les coulisses de Saturn : comment et pourquoi l’application a été construite.',
};

const ICONS: Record<string, React.ReactNode> = {
  'Le projet': <NotebookPen size={30} />,
  Technique: <Code2 size={30} />,
};

export default function BlogPage() {
  const [featured, ...rest] = POSTS;
  return (
    <SitePage>
      <PageHero
        eyebrow="Blog"
        title="Les coulisses de Saturn"
        text="Comment Saturn est construit, ce que j’ai appris en chemin et ce qui arrive bientôt."
      />

      <div className="max-w-7xl mx-auto px-5 sm:px-8 pb-20 lg:pb-28">
        {/* Article à la une */}
        <Link
          href={`/blog/${featured.slug}`}
          className="group grid lg:grid-cols-2 rounded-[2rem] overflow-hidden bg-white border border-[rgba(60,52,40,0.10)] hover:shadow-[0_20px_50px_rgba(60,52,40,0.12)] transition-shadow"
        >
          <div className={`min-h-56 lg:min-h-80 flex items-center justify-center ${featured.tint}`} aria-hidden>
            <span className="w-24 h-24 rounded-[1.75rem] bg-white/10 flex items-center justify-center">
              {ICONS[featured.category] ?? <NotebookPen size={30} />}
            </span>
          </div>
          <div className="p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
            <p className="text-sm font-bold text-[#C17629]">{featured.category}</p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold leading-tight group-hover:text-[#A5621F] transition-colors">
              {featured.title}
            </h2>
            <p className="mt-4 text-lg text-[#6B655C] leading-relaxed">{featured.excerpt}</p>
            <p className="mt-6 flex items-center gap-2 text-sm text-[#9C968B]">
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
                  <div className={`h-40 flex items-center justify-center ${p.tint}`} aria-hidden>
                    <span className="w-16 h-16 rounded-2xl bg-white/30 flex items-center justify-center">
                      {ICONS[p.category] ?? <NotebookPen size={30} />}
                    </span>
                  </div>
                  <div className="p-6 flex flex-col flex-1">
                    <p className="text-sm font-bold text-[#C17629]">{p.category}</p>
                    <h2 className="mt-2 font-display text-xl font-semibold leading-snug group-hover:text-[#A5621F] transition-colors">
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

        <p className="mt-14 text-[15px] text-[#6B655C]">
          Le code de Saturn est ouvert :{' '}
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#C17629] hover:underline">
            le lire sur GitHub
          </a>
          .
        </p>
      </div>
    </SitePage>
  );
}
