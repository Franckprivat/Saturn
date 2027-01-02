'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import {
  Bell, ChevronRight, Flag, Menu, MessageCircle, Palette, Phone, ShieldCheck, Tent, Users, X, type LucideIcon,
} from 'lucide-react';
import { SaturnLogo } from '@/components/ui/SaturnLogo';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { HelpSearch } from '@/components/help/HelpSearch';
import { HELP_TOPICS, articlesOf, findArticle, type HelpIconName, type HelpTopicId } from '@/lib/help';

const ICONS: Record<HelpIconName, LucideIcon> = {
  flag: Flag,
  message: MessageCircle,
  users: Users,
  planet: Tent,
  phone: Phone,
  bell: Bell,
  palette: Palette,
  shield: ShieldCheck,
};

export function HelpIcon({ name, size = 18 }: { name: HelpIconName; size?: number }) {
  const Icon = ICONS[name];
  return <Icon size={size} strokeWidth={2.2} aria-hidden="true" />;
}

// Le centre d'aide garde les couleurs claires de l'accueil, quel que soit le
// thème choisi dans le profil : on fixe ici les couleurs de daisyUI.
const LIGHT_THEME = {
  '--color-base-100': '#FFFFFF',
  '--color-base-200': '#F5F4EE',
  '--color-base-300': '#E4E1D6',
  '--color-base-content': '#2B2A27',
  '--color-primary': '#9D5A14',
  '--color-primary-content': '#FFFFFF',
  colorScheme: 'light',
} as CSSProperties;

/** Rubrique et article ouverts, d'après l'adresse (/aide/rubrique/x ou /aide/article). */
function useCurrent(): { topic?: HelpTopicId; slug?: string } {
  const pathname = usePathname();
  const parts = pathname.split('/').filter(Boolean); // ['aide', ...]
  if (parts[1] === 'rubrique') return { topic: parts[2] as HelpTopicId };
  if (parts[1]) {
    const a = findArticle(parts[1]);
    if (a) return { topic: a.topic, slug: a.slug };
  }
  return {};
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const current = useCurrent();
  return (
    <nav aria-label="Rubriques d’aide">
      <ul className="menu w-full max-w-full gap-1 px-3 py-4 text-[15px]">
        {HELP_TOPICS.map((t) => {
          const active = current.topic === t.id;
          return (
            <li key={t.id}>
              <details open={active || undefined}>
                <summary className={`py-2.5 font-semibold rounded-xl ${active ? 'text-[#2B2A27]' : 'text-[#4A453E]'}`}>
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      active ? 'bg-[#9D5A14] text-white' : 'bg-[#F1ECE1] text-[#8A5A26]'
                    }`}
                  >
                    <HelpIcon name={t.icon} size={16} />
                  </span>
                  {t.title}
                </summary>
                <ul className="ms-7! min-w-0 before:bg-[#E8E2D6]!">
                  <li>
                    <Link
                      href={`/aide/rubrique/${t.id}`}
                      onClick={onNavigate}
                      className={`rounded-lg text-[14px] whitespace-normal ${active && !current.slug ? 'bg-[#9D5A14]/12 text-[#8A5A26] font-semibold' : 'text-[#6B655C]'}`}
                    >
                      Tout sur cette rubrique
                    </Link>
                  </li>
                  {articlesOf(t.id).map((a) => (
                    <li key={a.slug}>
                      <Link
                        href={`/aide/${a.slug}`}
                        onClick={onNavigate}
                        aria-current={current.slug === a.slug ? 'page' : undefined}
                        className={`rounded-lg text-[14px] leading-snug whitespace-normal ${
                          current.slug === a.slug ? 'bg-[#9D5A14]/12 text-[#8A5A26] font-semibold' : 'text-[#4A453E]'
                        }`}
                      >
                        {a.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Mise en page du centre d'aide : en-tête, rubriques à gauche (tiroir sur
 * téléphone), contenu au centre et pied de page du site.
 */
export function HelpShell({ children, headerSearch = true }: { children: ReactNode; headerSearch?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);

  // Bloque le défilement de la page derrière le tiroir ouvert
  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen]);

  return (
    <div style={LIGHT_THEME} className="min-h-screen flex flex-col bg-[#FBFAF7] text-[#2B2A27]">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-[rgba(60,52,40,0.08)]">
        <div className="flex items-center gap-3 h-16 px-3 sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Afficher les rubriques"
            className="btn btn-ghost btn-circle lg:hidden"
          >
            <Menu size={22} />
          </button>
          {/* Deux blocs : le logo ramène à l'accueil du site, « Help Center » à l'accueil de l'aide */}
          <div className="flex items-center shrink-0">
            <Link
              href="/"
              title="Accueil de Saturn"
              className="flex items-center gap-2 rounded-full pl-1 pr-3 py-1 hover:bg-[#F5F4EE] transition-colors"
            >
              <SaturnLogo size={34} tone="dark" />
              <span className="font-display font-semibold text-lg tracking-tight">Saturn</span>
            </Link>
            <span className="w-px h-6 bg-[rgba(60,52,40,0.18)] mx-1" aria-hidden="true" />
            <Link
              href="/aide"
              title="Accueil du Help Center"
              className="font-display font-semibold text-lg tracking-tight text-[#9D5A14] rounded-full px-3 py-1.5 hover:bg-[#FBF1E2] transition-colors whitespace-nowrap"
            >
              Help Center
            </Link>
          </div>
          <div className="flex-1" />
          {headerSearch && (
            <div className="hidden md:block w-full max-w-xs">
              <HelpSearch size="sm" />
            </div>
          )}
          <Link href="/chat" prefetch={false} className="btn btn-primary rounded-full px-5 hidden sm:inline-flex">
            Ouvrir Saturn
          </Link>
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Rubriques, toujours visibles sur grand écran */}
        <aside className="hidden lg:block w-80 shrink-0 border-r border-[rgba(60,52,40,0.08)] bg-white">
          <div className="sticky top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto overflow-x-hidden">
            <Sidebar />
          </div>
        </aside>

        <main id="contenu" tabIndex={-1} className="flex-1 min-w-0 outline-none">{children}</main>
      </div>

      {/* Tiroir des rubriques sur téléphone et tablette */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Rubriques d’aide">
          <button type="button" aria-label="Fermer" onClick={() => setMenuOpen(false)} className="absolute inset-0 bg-black/40 help-fade-in" />
          <div className="absolute inset-y-0 left-0 w-[86%] max-w-sm bg-white shadow-2xl overflow-y-auto help-slide-in">
            <div className="flex items-center justify-between h-16 px-4 border-b border-[rgba(60,52,40,0.08)]">
              <span className="font-display font-semibold text-lg">Rubriques</span>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Fermer" className="btn btn-ghost btn-circle">
                <X size={22} />
              </button>
            </div>
            <div className="px-4 pt-4 md:hidden">
              <HelpSearch size="sm" onNavigate={() => setMenuOpen(false)} />
            </div>
            <Sidebar onNavigate={() => setMenuOpen(false)} />
            <div className="px-6 pb-8">
              <Link href="/chat" prefetch={false} className="btn btn-primary rounded-full w-full">
                Ouvrir Saturn <ChevronRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      )}

      <SiteFooter tone="light" />
    </div>
  );
}
