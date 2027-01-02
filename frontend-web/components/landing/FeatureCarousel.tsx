'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export type Slide = {
  /** Titre sur deux lignes, comme « Discutez / en temps réel » */
  title: [string, string];
  text: string;
  visual: ReactNode;
  link?: { label: string; href: string };
};

/**
 * Carrousel de fonctionnalités : une grande carte par diapositive, avec
 * flèches, points et glissement au doigt (scroll-snap natif, pas de lib).
 * Pas de défilement automatique : on laisse le visiteur lire à son rythme.
 */
export function FeatureCarousel({ slides }: { slides: Slide[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const goTo = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(slides.length - 1, i));
    el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' });
  }, [slides.length]);

  // Suit la diapositive visible quand on glisse au doigt ou au pavé tactile
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setIndex(Math.round(el.scrollLeft / el.clientWidth)));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      role="region"
      aria-roledescription="carrousel"
      aria-label="Fonctionnalités de Saturn"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') goTo(index + 1);
        if (e.key === 'ArrowLeft') goTo(index - 1);
      }}
    >
      <div
        ref={track}
        className="flex overflow-x-auto snap-x snap-mandatory landing-no-scrollbar"
      >
        {slides.map((s, i) => (
          <div
            key={s.title.join(' ')}
            role="group"
            aria-roledescription="diapositive"
            aria-label={`Diapositive ${i + 1} sur ${slides.length}`}
            aria-hidden={i !== index}
            className="snap-start shrink-0 w-full px-1"
          >
            <div className="grid lg:grid-cols-2 gap-8 lg:gap-14 items-center rounded-[2rem] bg-white border border-[rgba(60,52,40,0.08)] p-6 sm:p-10 lg:p-14 h-full">
              <div className="order-2 lg:order-1">
                <h3 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold leading-[1.1] tracking-tight">
                  <span className="block">{s.title[0]}</span>
                  <span className="block text-[#9D5A14]">{s.title[1]}</span>
                </h3>
                <p className="mt-6 text-lg text-[#6B655C] leading-relaxed max-w-lg">{s.text}</p>
                {s.link && (
                  <a
                    href={s.link.href}
                    tabIndex={i === index ? 0 : -1}
                    className="landing-pill landing-pill-outline mt-8"
                  >
                    {s.link.label}
                  </a>
                )}
              </div>
              <div className="order-1 lg:order-2">{s.visual}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={() => goTo(index - 1)}
          disabled={index === 0}
          aria-label="Diapositive précédente"
          className="landing-round-btn"
        >
          <ChevronLeft size={22} aria-hidden />
        </button>
        <div className="flex items-center gap-2">
          {slides.map((s, i) => (
            <button
              key={s.title.join(' ')}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Aller à la diapositive ${i + 1}`}
              aria-current={i === index}
              className={`h-2.5 rounded-full transition-all ${i === index ? 'w-8 bg-[#9D5A14]' : 'w-2.5 bg-[#2B2A27]/20 hover:bg-[#2B2A27]/40'}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => goTo(index + 1)}
          disabled={index === slides.length - 1}
          aria-label="Diapositive suivante"
          className="landing-round-btn"
        >
          <ChevronRight size={22} aria-hidden />
        </button>
      </div>
      <p className="sr-only" aria-live="polite">
        Diapositive {index + 1} sur {slides.length}
      </p>
    </div>
  );
}
