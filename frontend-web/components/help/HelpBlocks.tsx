import Link from 'next/link';
import { ArrowRight, ChevronRight, LifeBuoy } from 'lucide-react';
import { HelpIcon } from '@/components/help/HelpShell';
import { ISSUES_URL } from '@/components/landing/LegalPage';
import { articlesOf, type HelpArticle, type HelpTopic } from '@/lib/help';

/** Carte d'une rubrique : icône dans un carré blanc, titre et description, sur fond sable uni. */
export function TopicCard({ topic }: { topic: HelpTopic }) {
  return (
    <Link
      href={`/aide/rubrique/${topic.id}`}
      className="card group bg-[#F4F1EA] rounded-3xl overflow-hidden border border-transparent transition duration-200 hover:bg-[#EFEADF] hover:border-[#9D5A14]/25 focus-visible:outline-2 focus-visible:outline-[#9D5A14]"
    >
      <figure className="pt-6 sm:pt-8 pb-1 justify-start px-4 sm:px-5">
        <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white text-[#9D5A14] flex items-center justify-center shadow-[0_6px_16px_-8px_rgba(120,80,30,0.35)] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105 [&>svg]:w-6 [&>svg]:h-6 sm:[&>svg]:w-7 sm:[&>svg]:h-7">
          <HelpIcon name={topic.icon} size={28} />
        </span>
      </figure>
      <div className="card-body gap-1.5 p-4 sm:p-5">
        <h3 className="card-title font-display text-[15px] sm:text-[17px] leading-snug">{topic.title}</h3>
        <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#6B655C]">{topic.description}</p>
        <span className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-[#9D5A14]">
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
              <span className="block font-semibold text-[15.5px] text-[#A8631F] group-hover:text-[#9D5A14]">{a.title}</span>
              {withSummary && <span className="block mt-0.5 text-[14px] text-[#6B655C]">{a.summary}</span>}
            </span>
            <ChevronRight size={18} className="text-[#C9C2B5] group-hover:text-[#9D5A14] group-hover:translate-x-0.5 transition shrink-0" />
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
        <span className="w-20 h-20 rounded-full bg-[#9D5A14]/15 text-[#E3A765] flex items-center justify-center">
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
