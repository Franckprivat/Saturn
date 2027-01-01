import Link from 'next/link';
import { ArrowRight, ChevronRight, LifeBuoy } from 'lucide-react';
import { HelpIcon } from '@/components/help/HelpShell';
import { ISSUES_URL } from '@/components/LegalPage';
import { articlesOf, type HelpArticle, type HelpTopic } from '@/lib/help';

/** Carte d'une rubrique : grande icône sur fond chaud, titre et description. */
export function TopicCard({ topic }: { topic: HelpTopic }) {
  return (
    <Link
      href={`/aide/rubrique/${topic.id}`}
      className="card group bg-white border border-[rgba(60,52,40,0.08)] rounded-3xl overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_rgba(120,80,30,0.45)] hover:border-[#C17629]/30 focus-visible:outline-2 focus-visible:outline-[#C17629]"
    >
      <figure className="h-28 sm:h-36 bg-gradient-to-br from-[#FBF1E2] via-[#F8E6CC] to-[#F2D3A8] relative">
        <span className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/35" aria-hidden="true" />
        <span className="absolute left-5 bottom-4 w-10 h-10 rounded-full bg-white/30" aria-hidden="true" />
        <span className="relative w-14 h-14 sm:w-[72px] sm:h-[72px] rounded-full bg-white text-[#C17629] flex items-center justify-center shadow-[0_10px_24px_-10px_rgba(193,118,41,0.55)] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 [&>svg]:w-6 [&>svg]:h-6 sm:[&>svg]:w-8 sm:[&>svg]:h-8">
          <HelpIcon name={topic.icon} size={32} />
        </span>
      </figure>
      <div className="card-body gap-1.5 p-4 sm:p-5">
        <h3 className="card-title font-display text-[15px] sm:text-[17px] leading-snug">{topic.title}</h3>
        <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#6B655C]">{topic.description}</p>
        <span className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-[#C17629]">
          {articlesOf(topic.id).length} articles
          <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}

/** Liste d'articles : un lien ambre par ligne, séparés d'un trait fin. */
export function ArticleList({ articles, withSummary = false }: { articles: HelpArticle[]; withSummary?: boolean }) {
  return (
    <ul className="divide-y divide-[rgba(60,52,40,0.08)] rounded-2xl bg-white border border-[rgba(60,52,40,0.08)] overflow-hidden">
      {articles.map((a) => (
        <li key={a.slug}>
          <Link href={`/aide/${a.slug}`} className="group flex items-center gap-3 px-5 py-4 hover:bg-[#FBF6EE] transition-colors">
            <span className="flex-1 min-w-0">
              <span className="block font-semibold text-[15.5px] text-[#A8631F] group-hover:text-[#C17629]">{a.title}</span>
              {withSummary && <span className="block mt-0.5 text-[14px] text-[#6B655C]">{a.summary}</span>}
            </span>
            <ChevronRight size={18} className="text-[#C9C2B5] group-hover:text-[#C17629] group-hover:translate-x-0.5 transition shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Dernier recours : signaler un problème sur GitHub. */
export function ContactCard() {
  return (
    <section className="card sm:card-side items-center bg-[#2B2A27] text-white rounded-3xl overflow-hidden">
      <figure className="pt-8 sm:pt-0 sm:pl-8 shrink-0">
        <span className="w-20 h-20 rounded-full bg-[#C17629]/15 text-[#E3A765] flex items-center justify-center">
          <LifeBuoy size={38} strokeWidth={1.8} aria-hidden="true" />
        </span>
      </figure>
      <div className="card-body items-center text-center sm:items-start sm:text-left p-7 sm:p-8">
        <h2 className="card-title font-display text-xl">Tu ne trouves pas ta réponse ?</h2>
        <p className="text-white/70 text-[15px] leading-relaxed">
          Saturn est un projet ouvert. Décris ton souci sur GitHub : on te répond et on complète l’aide si besoin.
        </p>
        <div className="card-actions mt-2">
          <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer" className="btn btn-primary rounded-full px-6 border-0">
            Signaler un problème
            <ArrowRight size={17} />
          </a>
        </div>
      </div>
    </section>
  );
}
