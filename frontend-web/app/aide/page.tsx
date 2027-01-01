import type { Metadata } from 'next';
import { HelpShell, HelpIcon } from '@/components/help/HelpShell';
import { HelpSearch } from '@/components/help/HelpSearch';
import { ArticleList, ContactCard, TopicCard } from '@/components/help/HelpBlocks';
import { LifeBuoy, MessageCircleQuestion, UserRound } from 'lucide-react';
import Link from 'next/link';
import { HELP_TOPICS, POPULAR_ARTICLES, POPULAR_TOPICS, articlesOf, findArticle, topicOf } from '@/lib/help';

export const metadata: Metadata = {
  title: 'Saturn Help Center',
  description: 'Réponses aux questions fréquentes sur Saturn : discussions, amis, communautés, appels et compte.',
};

/** Avatar rond d'une bulle : une simple icône */
function BubbleAvatar({ children, tone }: { children: React.ReactNode; tone: 'light' | 'amber' }) {
  return (
    <div className="chat-image avatar">
      <div
        className={`w-9 rounded-full flex! items-center justify-center shadow-sm ${
          tone === 'amber' ? 'bg-[#C17629] text-white' : 'bg-white text-[#8A5A26]'
        }`}
      >
        {children}
      </div>
    </div>
  );
}

/** Petite conversation qui illustre l'en-tête de l'aide */
function HeroBubbles() {
  return (
    <div className="hidden md:flex flex-col gap-1 w-72 shrink-0 select-none" aria-hidden="true">
      <div className="chat chat-start help-pop" style={{ animationDelay: '80ms' }}>
        <BubbleAvatar tone="light"><UserRound size={18} strokeWidth={2.2} /></BubbleAvatar>
        <div className="chat-bubble bg-white text-[#2B2A27] text-[14px] shadow-sm">Comment je rejoins une communauté ?</div>
      </div>
      <div className="chat chat-end help-pop" style={{ animationDelay: '420ms' }}>
        <BubbleAvatar tone="amber"><MessageCircleQuestion size={18} strokeWidth={2.2} /></BubbleAvatar>
        <div className="chat-bubble chat-bubble-primary text-[14px] shadow-sm">
          Communautés, puis Rejoindre : colle ton lien d’invitation.
        </div>
      </div>
      <div className="chat chat-start help-pop" style={{ animationDelay: '760ms' }}>
        <BubbleAvatar tone="light"><UserRound size={18} strokeWidth={2.2} /></BubbleAvatar>
        <div className="chat-bubble bg-white text-[#2B2A27] text-[14px] shadow-sm">Merci, c’est fait !</div>
      </div>
    </div>
  );
}

export default function HelpHomePage() {
  return (
    <HelpShell headerSearch={false}>
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-14">
        {/* En-tête : question et recherche */}
        <section className="relative rounded-[2rem] bg-gradient-to-br from-[#FDF6EC] via-[#F9E9D2] to-[#F3D6AE] px-6 sm:px-10 py-10 sm:py-12">
          <div className="absolute inset-0 overflow-hidden rounded-[2rem] pointer-events-none" aria-hidden="true">
            <span className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-white/30" />
            <span className="absolute right-40 -bottom-24 w-56 h-56 rounded-full bg-white/20" />
          </div>
          <div className="relative flex items-center gap-10">
            <div className="flex-1 min-w-0">
              <span className="badge border-0 bg-white/70 text-[#8A5A26] font-semibold gap-1.5 px-3 py-3">
                <LifeBuoy size={15} strokeWidth={2.3} /> Help Center
              </span>
              <h1 className="font-display text-3xl sm:text-[2.6rem] leading-tight font-semibold mt-4">
                Comment pouvons-nous t’aider ?
              </h1>
              <p className="mt-3 text-[16px] text-[#6B5A45] max-w-lg">
                Des réponses courtes et claires pour profiter de Saturn, sur le site comme sur ton téléphone.
              </p>
              <div className="mt-7 max-w-xl">
                <HelpSearch size="lg" />
              </div>
            </div>
            <HeroBubbles />
          </div>
        </section>

        {/* Rubriques populaires */}
        <section>
          <h2 className="font-display text-2xl font-semibold mb-5">Rubriques populaires</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {POPULAR_TOPICS.map((id) => (
              <TopicCard key={id} topic={topicOf(id)} />
            ))}
          </div>
        </section>

        {/* Articles populaires */}
        <section className="grid lg:grid-cols-[1fr_18rem] gap-8 items-start">
          <div>
            <h2 className="font-display text-2xl font-semibold mb-5">Articles populaires</h2>
            <ArticleList articles={POPULAR_ARTICLES.map((s) => findArticle(s)!)} />
          </div>
          {/* Toutes les rubriques, en raccourcis */}
          <div>
            <h2 className="font-display text-2xl font-semibold mb-5">Toutes les rubriques</h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {HELP_TOPICS.map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/aide/rubrique/${t.id}`}
                    className="flex items-center gap-3 rounded-2xl px-3 py-2.5 bg-white border border-[rgba(60,52,40,0.08)] hover:border-[#C17629]/40 hover:bg-[#FBF6EE] transition"
                  >
                    <span className="w-9 h-9 rounded-full flex items-center justify-center bg-[#F1ECE1] text-[#8A5A26] shrink-0">
                      <HelpIcon name={t.icon} size={17} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[14.5px] font-semibold leading-tight truncate">{t.title}</span>
                      <span className="block text-[12.5px] text-[#8A8378]">{articlesOf(t.id).length} articles</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <ContactCard />
      </div>
    </HelpShell>
  );
}
