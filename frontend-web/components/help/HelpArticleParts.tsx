'use client';

import { useState } from 'react';
import { Check, Globe, Heart, Link2, Smartphone, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { ISSUES_URL } from '@/components/landing/LegalPage';

export function CopyLinkButton() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch { /* presse-papiers refusé : rien à faire */ }
      }}
      className="btn btn-sm rounded-full bg-[#F1ECE1] border-0 text-[#2B2A27] hover:bg-[#E8E0CF] shrink-0 self-start"
    >
      {copied ? <Check size={15} className="text-[#0F7A4E]" /> : <Link2 size={15} />}
      {copied ? 'Lien copié' : 'Copier le lien'}
    </button>
  );
}

/** Étapes numérotées, reliées par un trait vertical. */
function Steps({ steps }: { steps: string[] }) {
  return (
    <ol className="relative mt-6 space-y-5">
      {steps.map((s, i) => (
        <li key={i} className="relative flex gap-4 help-pop" style={{ animationDelay: `${i * 70}ms` }}>
          {i < steps.length - 1 && (
            <span className="absolute left-[17px] top-10 bottom-[-20px] w-0.5 bg-[#EADFCB]" aria-hidden="true" />
          )}
          <span className="relative z-10 w-9 h-9 rounded-full bg-[#9D5A14] text-white font-bold text-[15px] flex items-center justify-center shrink-0 shadow-[0_4px_12px_-4px_rgba(157,90,20,0.7)]">
            {i + 1}
          </span>
          <p className="pt-1.5 text-[16.5px] leading-relaxed text-[#3A3632]">{s}</p>
        </li>
      ))}
    </ol>
  );
}

/** Étapes sur le site et, quand elles diffèrent, dans l'appli mobile (deux onglets). */
export function ArticleSteps({ web, mobile }: { web: string[]; mobile?: string[] }) {
  const [tab, setTab] = useState<'web' | 'mobile'>('web');
  if (!mobile) return <Steps steps={web} />;
  return (
    <div>
      <div role="tablist" aria-label="Appareil" className="tabs tabs-box inline-flex bg-[#F1ECE1] rounded-full p-1">
        {([
          ['web', 'Sur le site', Globe],
          ['mobile', 'Sur l’appli mobile', Smartphone],
        ] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`tab rounded-full! gap-2 px-4 font-semibold ${tab === key ? 'tab-active bg-white! text-[#2B2A27]! shadow-sm' : 'text-[#6B655C]'}`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
      <Steps key={tab} steps={tab === 'web' ? web : mobile} />
    </div>
  );
}

/**
 * « Cet article t'a-t-il aidé ? » : carte flottante en bas à droite sur
 * ordinateur, à la fin de l'article sur téléphone. La réponse reste sur
 * l'appareil, rien n'est envoyé.
 */
export function ArticleFeedback() {
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  const [closed, setClosed] = useState(false);

  if (closed) return null;

  return (
    <div className="mt-12 lg:mt-0 lg:fixed lg:bottom-6 lg:right-6 lg:z-20 lg:w-80 help-pop">
      <div className="card bg-white border border-[rgba(60,52,40,0.10)] shadow-[0_18px_45px_-15px_rgba(60,40,20,0.35)] rounded-2xl">
        <div className="card-body p-5 gap-3">
          <button
            type="button"
            onClick={() => setClosed(true)}
            aria-label="Fermer"
            className="btn btn-ghost btn-xs btn-circle absolute right-3 top-3 text-[#716B62]"
          >
            <X size={15} />
          </button>
          {answer === null ? (
            <>
              <p className="font-display font-semibold text-[16px] pr-6">Cet article t’a-t-il aidé ?</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setAnswer('yes')} className="btn rounded-xl bg-[#F5F4EE] border-0 hover:bg-[#EFE6D6]">
                  <ThumbsUp size={16} /> Oui
                </button>
                <button type="button" onClick={() => setAnswer('no')} className="btn rounded-xl bg-[#F5F4EE] border-0 hover:bg-[#EFE6D6]">
                  <ThumbsDown size={16} /> Non
                </button>
              </div>
            </>
          ) : answer === 'yes' ? (
            <p className="flex items-center gap-3 text-[15px] pr-6">
              <span className="w-9 h-9 rounded-full bg-[#0F7A4E]/12 text-[#0F7A4E] flex items-center justify-center shrink-0">
                <Check size={18} strokeWidth={2.5} />
              </span>
              Super, merci pour ton retour !
            </p>
          ) : (
            <div className="flex items-start gap-3 pr-6">
              <span className="w-9 h-9 rounded-full bg-[#9D5A14]/12 text-[#9D5A14] flex items-center justify-center shrink-0">
                <Heart size={17} strokeWidth={2.3} />
              </span>
              <p className="text-[15px] leading-snug">
                Merci. Dis-nous ce qui manque{' '}
                <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer" className="link link-hover font-semibold text-[#9D5A14]">
                  sur GitHub
                </a>
                , on complètera l’article.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
