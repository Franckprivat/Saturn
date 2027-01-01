import type { ReactNode } from 'react';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { SiteFooter } from '@/components/SiteFooter';

/** Mise en page commune des pages du site : en-tête, contenu, pied de page */
export function SitePage({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4EE] text-[#2B2A27] overflow-x-clip">
      <LandingHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

/** Grand titre en haut d'une page du site */
export function PageHero({ eyebrow, title, text }: { eyebrow: string; title: ReactNode; text: string }) {
  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 sm:pt-20 pb-12 sm:pb-16">
      <p className="text-sm font-bold uppercase tracking-wider text-[#C17629]">{eyebrow}</p>
      <h1 className="mt-3 font-display text-5xl sm:text-6xl lg:text-7xl font-semibold leading-[1.02] tracking-tight max-w-4xl">
        {title}
      </h1>
      <p className="mt-6 text-lg sm:text-xl text-[#6B655C] leading-relaxed max-w-2xl">{text}</p>
    </section>
  );
}
