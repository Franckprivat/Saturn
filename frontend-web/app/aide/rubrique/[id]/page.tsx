import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { HelpShell } from '@/components/help/HelpShell';
import { ArticleList, ContactCard } from '@/components/help/HelpBlocks';
import { HelpIcon } from '@/components/help/HelpShell';
import { HELP_TOPICS, articlesOf, type HelpTopicId } from '@/lib/help';

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return HELP_TOPICS.map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const topic = HELP_TOPICS.find((t) => t.id === id);
  if (!topic) return { title: 'Saturn Help Center' };
  return { title: `${topic.title} · Saturn Help Center`, description: topic.description, alternates: { canonical: `/aide/rubrique/${topic.id}` } };
}

export default async function HelpTopicPage({ params }: Props) {
  const { id } = await params;
  const topic = HELP_TOPICS.find((t) => t.id === id);
  if (!topic) notFound();
  const articles = articlesOf(topic.id as HelpTopicId);

  return (
    <HelpShell>
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
        <div className="breadcrumbs text-[14px] text-[#6B655C] p-0">
          <ul>
            <li><Link href="/aide">Help Center</Link></li>
            <li className="text-[#2B2A27] font-semibold">{topic.title}</li>
          </ul>
        </div>

        <header className="mt-6 flex items-center gap-5">
          <span className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-[#F4F1EA] text-[#9D5A14] flex items-center justify-center shrink-0">
            <HelpIcon name={topic.icon} size={40} />
          </span>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight">{topic.title}</h1>
            <p className="mt-2 text-[16px] text-[#6B655C]">{topic.description}</p>
          </div>
        </header>

        <div className="mt-10">
          <ArticleList articles={articles} withSummary />
        </div>

        <div className="mt-14">
          <ContactCard />
        </div>
      </div>
    </HelpShell>
  );
}
