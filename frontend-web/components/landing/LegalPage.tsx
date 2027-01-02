import Link from 'next/link';
import type { ReactNode } from 'react';
import { SaturnLogo } from '@/components/ui/SaturnLogo';
import { SiteFooter } from '@/components/layout/SiteFooter';

// Mise en page commune des pages légales : même en-tête et même pied de page que l'accueil
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4EE] text-[#2B2A27]">
      <header className="border-b border-[rgba(60,52,40,0.08)]">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-5 sm:px-8 py-3">
          <Link href="/" className="flex items-center gap-2" aria-label="Saturn, accueil">
            <SaturnLogo size={40} tone="dark" />
            <span className="font-display font-semibold text-xl tracking-tight">Saturn</span>
          </Link>
          <Link href="/" className="text-[15px] font-semibold text-[#6B655C] hover:text-[#2B2A27]">
            Retour à l’accueil
          </Link>
        </div>
      </header>
      <main id="contenu" tabIndex={-1} className="flex-1 max-w-3xl w-full mx-auto px-5 sm:px-8 py-14 outline-none">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">{title}</h1>
        <p className="mt-3 text-sm text-[#6B655C]">Dernière mise à jour : {updated}</p>
        <div className="mt-10 space-y-8 text-[17px] leading-relaxed text-[#4A453E] [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-[#2B2A27] [&_h2]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_p+p]:mt-3 [&_ul+p]:mt-3 [&_p+ul]:mt-3 [&_a]:text-[#9D5A14] [&_a]:font-semibold [&_a:hover]:underline">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export const ISSUES_URL = 'https://github.com/Franckprivat/Saturn/issues';
