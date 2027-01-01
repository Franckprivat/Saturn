import type { Metadata } from 'next';
import { HelpShell } from '@/components/help/HelpShell';
import { HelpSearch } from '@/components/help/HelpSearch';
import { ArticleList, ContactCard, TopicCard } from '@/components/help/HelpBlocks';
import { MessageCircleQuestion, UserRound } from 'lucide-react';
import { POPULAR_ARTICLES, POPULAR_TOPICS, findArticle, topicOf } from '@/lib/help';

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
              <h1 className="font-display text-3xl sm:text-[2.6rem] leading-tight font-semibold">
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
        <section>
          <h2 className="font-display text-2xl font-semibold mb-5">Articles populaires</h2>
          <ArticleList articles={POPULAR_ARTICLES.map((s) => findArticle(s)!)} />
        </section>

        <ContactCard />
      </div>
    </HelpShell>
  );
}
