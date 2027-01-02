'use client';

import { BellIcon, ChatIcon, CommunityIcon, PhoneIcon, UsersIcon } from '@/components/ui/Icons';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { getSession } from '@/lib/auth-client';
import { api } from '@/lib/api';
import { useChatStore } from '@/store/chatStore';
import { useThemeStore } from '@/store/themeStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useActivityStore } from '@/store/activityStore';
import { ActivityPanel, recentOf } from '@/components/layout/ActivityPanel';
import { syncPush } from '@/lib/push';
import { SaturnLogo } from '@/components/ui/SaturnLogo';
import { CallManager } from '@/components/calls/CallManager';
import { useChatSocket } from '@/hooks/useChatSocket';
import { useGlobalChatEvents } from '@/hooks/useGlobalChatEvents';
import { useBadgeStore } from '@/store/badgeStore';
import { mediaUrl } from '@/lib/media';
import { ToastHost } from '@/components/ui/Toast';
import { useMobileNavStore } from '@/store/mobileNavStore';
import { cx } from '@/components/chat/utils';

// Pages affichées sans la barre de navigation de l'app (pages du site + authentification)
const AUTH_ROUTES = ['/', '/login', '/signup', '/forgot-password', '/reset-password', '/fonctionnalites', '/nouveautes', '/blog'];

// Entrée de la barre latérale (ordinateur) : icône dans une pastille douce,
// nom en dessous, comme la barre du bas sur téléphone. Le badge est collé
// au coin de l'icône, pas au coin de la pastille.
function RailItem({
  label,
  active,
  badge,
  children,
}: {
  label: string;
  active: boolean;
  badge?: number;
  children: React.ReactNode;
}) {
  return (
    <>
      <span className={cx('sat-rail-pill', active && 'is-active')}>
        <span className="relative inline-flex">
          {children}
          {badge && badge > 0 ? (
            <span
              className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-[9px] font-black flex items-center justify-center text-white"
              style={{ background: 'var(--sat-dnd)', border: '2px solid var(--sat-sidebar)' }}
            >
              {badge > 99 ? '99+' : badge}
            </span>
          ) : null}
        </span>
      </span>
      <span className="sat-rail-label">{label}</span>
    </>
  );
}

function NavIcon({
  href,
  label,
  active,
  badge,
  children,
}: {
  href: string;
  label: string;
  active: boolean;
  badge?: number;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className="sat-rail-item"
      style={{ color: active ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
    >
      <RailItem label={label} active={active} badge={badge}>{children}</RailItem>
    </Link>
  );
}

function TabBadge({ count }: { count?: number }) {
  if (!count || count <= 0) return null;
  return (
    <span
      className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-[9px] font-black flex items-center justify-center text-white"
      style={{ background: 'var(--sat-dnd)', border: '2px solid var(--sat-sidebar)' }}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

// Onglet de la barre du bas (téléphone) : largeur selon le libellé (flex-basis auto),
// pour que « Communautés » tienne entier jusqu'à 320 px. L'onglet actif a une
// pastille derrière l'icône, loin des bords de la barre.
function MobileTab({ href, label, active, badge, children }: {
  href: string; label: string; active: boolean; badge?: number; children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="sat-mobile-tab"
      style={{ color: active ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
    >
      <span className={cx('sat-tab-icon', active && 'is-active')}>
        {children}
        <TabBadge count={badge} />
      </span>
      <span>{label}</span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  useEffect(() => { void useNotificationStore.persist.rehydrate(); }, []);
  const pathname = usePathname();
  // Pont temps réel global : messages, réactions, reçus de lecture → store
  const socket = useChatSocket();
  useGlobalChatEvents(socket);
  const [user, setUser] = useState<{ id: string; name?: string | null; email?: string | null } | null>(null);
  const [profile, setProfile] = useState<{ image?: string; avatarColor?: string; nickname?: string } | null>(null);
  const totalUnread = useChatStore((s) => s.totalUnread());
  const friendRequestsBadge = useBadgeStore((s) => s.friendRequests);
  const missedCallsBadge = useBadgeStore((s) => s.missedCalls);
  const applyTheme = useThemeStore((s) => s.apply);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const notifRefMobile = useRef<HTMLDivElement>(null);
  const mobileNavHidden = useMobileNavStore((s) => s.hidden);
  // Cloche = demandes à traiter (serveur) + nouveautés non lues (hors messages)
  const pendingActivity = useActivityStore((s) => s.pendingCount());
  const unreadRecent = useNotificationStore((s) => recentOf(s.notifications).filter((n) => !n.read).length);
  const unreadCount = pendingActivity + unreadRecent;

  useEffect(() => { applyTheme(); }, []);

  // Permission de notification système, demandée au premier geste utilisateur
  // (les navigateurs exigent une interaction pour afficher la demande)
  useEffect(() => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'default') return;
    const ask = () => {
      Notification.requestPermission()
        .then((p) => { if (p === 'granted') void syncPush(); })
        .catch(() => {});
    };
    window.addEventListener('pointerdown', ask, { once: true });
    return () => window.removeEventListener('pointerdown', ask);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const t = e.target as Node;
      if (notifRef.current?.contains(t) || notifRefMobile.current?.contains(t)) return;
      setNotifOpen(false);
    };
    if (notifOpen) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [notifOpen]);

  const isAuthPage = AUTH_ROUTES.includes(pathname) || pathname.startsWith('/legal/') || pathname === '/aide' || pathname.startsWith('/aide/') || pathname.startsWith('/blog/');

  // Session, profil et badges : chargés une fois en entrant dans l'app, et non
  // plus à chaque changement de page (6 requêtes par clic auparavant). Les
  // badges se remettent à jour quand on revient sur l'onglet ; le temps réel
  // (socket) s'occupe du reste.
  const sessionLoaded = useRef(false);
  useEffect(() => {
    if (isAuthPage) { sessionLoaded.current = false; return; }
    if (sessionLoaded.current) return;
    sessionLoaded.current = true;
    getSession().then(({ data }) => {
      if (!data?.user) { sessionLoaded.current = false; return; }
      setUser(data.user);
      // Notifications push : abonnement de ce navigateur si déjà autorisé
      void syncPush();
      api.get('/users/me').then((res) => setProfile(res.data)).catch(() => {});
      // Badges initiaux (demandes d'amis, appels manqués)
      useBadgeStore.getState().refreshFriendRequests(data.user.id);
      useBadgeStore.getState().refreshMissedCalls();
      void useActivityStore.getState().refresh(data.user.id);
    }).catch(() => { sessionLoaded.current = false; });
  }, [isAuthPage]);

  // Profil modifié (photo, pseudo, couleur) : l'avatar de la barre suit
  useEffect(() => {
    const reload = () => { api.get('/users/me').then((res) => setProfile(res.data)).catch(() => {}); };
    window.addEventListener('saturn:profile-updated', reload);
    return () => window.removeEventListener('saturn:profile-updated', reload);
  }, []);

  useEffect(() => {
    if (!user) return;
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      useBadgeStore.getState().refreshFriendRequests(user.id);
      useBadgeStore.getState().refreshMissedCalls();
      void useActivityStore.getState().refresh(user.id);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user]);

  if (isAuthPage) return <>{children}<ToastHost /></>;

  const initial = (profile?.nickname || user?.name || user?.email || '?').charAt(0).toUpperCase();
  const avatarGradient = profile?.avatarColor || 'from-[#9D5A14] to-[#7A4410]';

  return (
    <div className="flex flex-col md:flex-row h-dvh overflow-hidden">

      {/* ── Colonne 1 : Nav latérale (80px) ── */}
      <aside
        className="hidden md:flex flex-col items-center pt-3 pb-4 gap-1 flex-shrink-0 overflow-y-auto scrollbar-none"
        style={{ width: 80, background: 'var(--sat-sidebar)', borderRight: '1px solid var(--sat-border)' }}
      >
        {/* Logo Saturn */}
        <Link href="/chat" title="Saturn" className="flex items-center justify-center mb-2">
          <SaturnLogo size={56} tone="auto" glow />
        </Link>

        {/* Navigation : la messagerie d'abord */}
        <NavIcon href="/chat" label="Discussions" active={pathname.startsWith('/chat')} badge={totalUnread}>
          <ChatIcon size={22} />
        </NavIcon>

        <NavIcon href="/calls" label="Appels" active={pathname.startsWith('/calls')} badge={missedCallsBadge}>
          <PhoneIcon size={22} />
        </NavIcon>

        <NavIcon href="/communities" label="Communautés" active={pathname.startsWith('/communities')}>
          <CommunityIcon size={22} />
        </NavIcon>

        <NavIcon href="/friends" label="Amis" active={pathname.startsWith('/friends')} badge={friendRequestsBadge}>
          <UsersIcon size={22} />
        </NavIcon>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Activité */}
        <div ref={notifRef} className="relative flex justify-center w-full">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            aria-expanded={notifOpen}
            className="sat-rail-item"
            style={{ color: notifOpen ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
          >
            <RailItem label="Activité" active={notifOpen} badge={unreadCount}>
              <BellIcon size={22} />
            </RailItem>
          </button>
          {notifOpen && <ActivityPanel onClose={() => setNotifOpen(false)} />}
        </div>

        {/* Avatar utilisateur */}
        <Link
          href="/profile"
          aria-current={pathname.startsWith('/profile') ? 'page' : undefined}
          className="sat-rail-item mt-1"
          style={{ color: pathname.startsWith('/profile') ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
        >
          <span className="relative">
            <span
              className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center text-sm font-black"
              style={{
                boxShadow: pathname.startsWith('/profile')
                  ? '0 0 0 2px var(--sat-accent), 0 0 0 4px var(--sat-sidebar)'
                  : '0 0 0 2px var(--sat-border-2)',
              }}
            >
              {profile?.image ? (
                <img src={mediaUrl(profile.image)} alt="" className="w-full h-full object-cover sat-avatar-bg" />
              ) : (
                <span className={`w-full h-full flex items-center justify-center text-white bg-gradient-to-br ${avatarGradient}`}>
                  {initial}
                </span>
              )}
            </span>
            {/* En ligne */}
            <span
              className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full"
              style={{ background: 'var(--sat-online)', border: '2px solid var(--sat-sidebar)' }}
            />
          </span>
          <span className="sat-rail-label">Profil</span>
        </Link>
      </aside>

      {/* ── Contenu principal ── */}
      <main id="contenu" tabIndex={-1} className="flex-1 flex overflow-hidden min-h-0 outline-none">
        {children}
      </main>

      {/* ── Barre de navigation du bas (téléphone) ── */}
      {!mobileNavHidden && (
        <nav
          className="md:hidden flex items-stretch justify-around flex-shrink-0 px-1"
          style={{
            background: 'var(--sat-sidebar)',
            borderTop: '1px solid var(--sat-border)',
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
        >
          <MobileTab href="/chat" label="Discussions" active={pathname.startsWith('/chat')} badge={totalUnread}>
            <ChatIcon size={22} />
          </MobileTab>
          <MobileTab href="/calls" label="Appels" active={pathname.startsWith('/calls')} badge={missedCallsBadge}>
            <PhoneIcon size={22} />
          </MobileTab>
          <MobileTab href="/communities" label="Communautés" active={pathname.startsWith('/communities')}>
            <CommunityIcon size={22} />
          </MobileTab>
          <MobileTab href="/friends" label="Amis" active={pathname.startsWith('/friends')} badge={friendRequestsBadge}>
            <UsersIcon size={22} />
          </MobileTab>
          <div ref={notifRefMobile} className="flex-[1_1_auto] flex">
            <button
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Activité"
              className="sat-mobile-tab"
              style={{ color: notifOpen ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
            >
              <span className={cx('sat-tab-icon', notifOpen && 'is-active')}>
                <BellIcon size={22} />
                <TabBadge count={unreadCount} />
              </span>
              Activité
            </button>
            {notifOpen && <ActivityPanel mobile onClose={() => setNotifOpen(false)} />}
          </div>
          <Link
            href="/profile"
            aria-label="Profil"
            className="sat-mobile-tab"
            style={{ color: pathname.startsWith('/profile') ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
          >
            <span className={cx('sat-tab-icon', pathname.startsWith('/profile') && 'is-active')}>
            <span
              className="w-[22px] h-[22px] rounded-full overflow-hidden flex items-center justify-center text-[10px] font-black"
              style={{ boxShadow: pathname.startsWith('/profile') ? '0 0 0 2px var(--sat-accent)' : '0 0 0 1.5px var(--sat-border-2)' }}
            >
              {profile?.image ? (
                <img src={mediaUrl(profile.image)} alt="" className="w-full h-full object-cover sat-avatar-bg" />
              ) : (
                <span className={`w-full h-full flex items-center justify-center text-white bg-gradient-to-br ${avatarGradient}`}>{initial}</span>
              )}
            </span>
            </span>
            Profil
          </Link>
        </nav>
      )}

      {/* ── Appels (global, ring partout) ── */}
      <CallManager />
      {/* Toasts d'erreur et de confirmation, sur toutes les pages */}
      <ToastHost />
    </div>
  );
}
