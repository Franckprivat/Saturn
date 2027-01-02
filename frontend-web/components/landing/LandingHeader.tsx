'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, LogOut, Menu, MessageCircle, UserRound, X } from 'lucide-react';
import { SaturnLogo } from '@/components/ui/SaturnLogo';
import { Avatar } from '@/components/ui/Avatar';
import { authClient } from '@/lib/auth-client';

// Pages du site, au centre de l'en-tête
export const SITE_NAV: { label: string; href: string }[] = [
  { label: 'Fonctionnalités', href: '/fonctionnalites' },
  { label: 'Nouveautés', href: '/nouveautes' },
  { label: 'Blog', href: '/blog' },
  { label: 'Aide', href: '/aide' },
];

type SessionUser = { name?: string | null; email?: string | null; image?: string | null; nickname?: string | null };

/** Compte connecté : avatar et pseudo, avec un petit menu */
function AccountMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const name = user.nickname || user.name || 'Mon compte';

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const signOut = async () => {
    await authClient.signOut();
    window.location.assign('/');
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Compte de ${name}`}
        className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full hover:bg-[var(--sat-hover)] transition-colors"
      >
        <Avatar user={{ nickname: name, email: user.email, image: user.image }} size="md" ring="none" />
        <span className="hidden sm:block font-semibold text-[15px] truncate max-w-[160px]">{name}</span>
        <ChevronDown size={16} aria-hidden className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 rounded-2xl border shadow-xl p-2 z-40"
          style={{ background: 'var(--sat-surface)', borderColor: 'var(--sat-border)' }}
        >
          <p className="px-3 py-2 font-semibold truncate sm:hidden">{name}</p>
          <Link role="menuitem" href="/chat" prefetch={false} className="landing-menu-item">
            <MessageCircle size={18} aria-hidden /> Mes discussions
          </Link>
          <Link role="menuitem" href="/profile" prefetch={false} className="landing-menu-item">
            <UserRound size={18} aria-hidden /> Mon profil
          </Link>
          <button role="menuitem" type="button" onClick={signOut} className="landing-menu-item w-full text-[#B3261E]">
            <LogOut size={18} aria-hidden /> Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * En-tête des pages du site : logo à gauche, pages au centre, et à droite
 * « Se connecter ↗ » (ou l'avatar et le pseudo si on est déjà connecté).
 * Sur téléphone, les pages passent dans un menu qui s'ouvre sous l'en-tête.
 */
export function LandingHeader() {
  const { data: session } = authClient.useSession();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const user = session?.user as SessionUser | undefined;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      className="sticky top-0 z-30 backdrop-blur border-b"
      style={{
        background: 'color-mix(in srgb, var(--sat-sidebar) 92%, transparent)',
        borderColor: 'var(--sat-border)',
        color: 'var(--sat-text)',
      }}
    >
      <div className="max-w-7xl mx-auto grid grid-cols-[auto_1fr_auto] items-center gap-4 px-5 sm:px-8 h-16 lg:h-[72px]">
        <Link href="/" className="flex items-center gap-2 shrink-0" aria-label="Saturn, accueil">
          <SaturnLogo size={40} />
          <span className="font-display font-semibold text-xl tracking-tight">Saturn</span>
        </Link>

        <nav aria-label="Pages du site" className="hidden lg:flex items-center justify-center gap-1 text-[15px] font-semibold">
          {SITE_NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? 'page' : undefined}
              className={`landing-nav-link inline-flex ${isActive(n.href) ? 'landing-nav-link-active' : ''}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="col-start-3 flex items-center justify-end gap-1">
          {user ? (
            <AccountMenu user={user} />
          ) : (
            <Link href="/login" prefetch={false} className="landing-pill landing-pill-outline">
              Se connecter <ArrowUpRight size={18} aria-hidden />
            </Link>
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
          className="lg:hidden border-t px-5 sm:px-8 pb-4 pt-1 flex flex-col text-lg font-semibold"
          style={{ borderColor: 'var(--sat-border)' }}
        >
          {SITE_NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              aria-current={isActive(n.href) ? 'page' : undefined}
              className="py-3 border-b last:border-b-0"
              style={{ borderColor: 'var(--sat-border)', color: isActive(n.href) ? 'var(--sat-accent)' : undefined }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
