'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { SaturnLogo } from '@/components/SaturnLogo';
import { authClient } from '@/lib/auth-client';
import { GITHUB_URL } from '@/components/SiteFooter';

const NAV: { label: string; href: string; external?: boolean }[] = [
  { label: 'Fonctionnalités', href: '#fonctionnalites' },
  { label: 'Nouveautés', href: '#nouveautes' },
  { label: 'Le projet', href: '#projet' },
  { label: 'Aide', href: '/aide' },
  { label: 'GitHub', href: GITHUB_URL, external: true },
];

/**
 * En-tête de l'accueil : liens à gauche, « Se connecter » (contour) et
 * « Créer un compte » (plein) à droite, en pilules.
 * Sur téléphone, les liens passent dans un menu qui s'ouvre sous l'en-tête.
 */
export function LandingHeader() {
  const { data: session } = authClient.useSession();
  const [open, setOpen] = useState(false);
  const signedIn = !!session?.user;

  // Échap ferme le menu
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header
      className="sticky top-0 z-30 backdrop-blur border-b"
      style={{
        background: 'color-mix(in srgb, var(--sat-sidebar) 92%, transparent)',
        borderColor: 'var(--sat-border)',
        color: 'var(--sat-text)',
      }}
    >
      <div className="max-w-7xl mx-auto flex items-center gap-4 px-5 sm:px-8 h-16 lg:h-[72px]">
        <Link href="/" className="flex items-center gap-2 shrink-0" aria-label="Saturn, accueil">
          <SaturnLogo size={40} />
          <span className="font-display font-semibold text-xl tracking-tight">Saturn</span>
        </Link>

        <nav aria-label="Navigation principale" className="hidden lg:flex items-center gap-1 ml-6 text-[15px] font-semibold">
          {NAV.map((n) =>
            n.external ? (
              <a key={n.href} href={n.href} target="_blank" rel="noopener noreferrer" className="landing-nav-link inline-flex">
                {n.label}
              </a>
            ) : (
              <a key={n.href} href={n.href} className="landing-nav-link inline-flex">
                {n.label}
              </a>
            ),
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {signedIn ? (
            <Link href="/chat" prefetch={false} className="landing-pill landing-pill-primary">
              Mes discussions
            </Link>
          ) : (
            <>
              <Link href="/login" prefetch={false} className="landing-pill landing-pill-outline hidden sm:inline-flex">
                Se connecter
              </Link>
              <Link href="/signup" className="landing-pill landing-pill-primary">
                Créer un compte
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="landing-menu"
            aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-[var(--sat-hover)] transition-colors"
          >
            {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="landing-menu"
          aria-label="Menu"
          className="lg:hidden border-t px-5 sm:px-8 pb-5 pt-2 flex flex-col text-lg font-semibold"
          style={{ borderColor: 'var(--sat-border)' }}
        >
          {NAV.map((n) => (
            <a
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              {...(n.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="py-3 border-b last:border-b-0"
              style={{ borderColor: 'var(--sat-border)' }}
            >
              {n.label}
            </a>
          ))}
          {!signedIn && (
            <Link href="/login" prefetch={false} className="landing-pill landing-pill-outline mt-4 sm:hidden justify-center">
              Se connecter
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
