'use client';

import { BellIcon, ChatIcon, HomeIcon, PhoneIcon, UsersIcon } from '@/components/Icons';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { getSession } from '@/lib/auth-client';
import { api } from '@/lib/api';
import { useChatStore } from '@/store/chatStore';
import { useThemeStore } from '@/store/themeStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useActivityStore } from '@/store/activityStore';
import { ActivityPanel, recentOf } from '@/components/ActivityPanel';
import { syncPush } from '@/lib/push';
import { SaturnLogo } from '@/components/SaturnLogo';
import { CallManager } from '@/components/CallManager';
import { useChatSocket } from '@/hooks/useChatSocket';
import { useGlobalChatEvents } from '@/hooks/useGlobalChatEvents';
import { useBadgeStore } from '@/store/badgeStore';
import { mediaUrl } from '@/lib/media';
import { ToastHost } from '@/components/Toast';
import { useMobileNavStore } from '@/store/mobileNavStore';

// Pages affichées sans la barre de navigation de l'app (pages du site + authentification)
const AUTH_ROUTES = ['/', '/login', '/signup', '/forgot-password', '/reset-password', '/fonctionnalites', '/nouveautes', '/blog'];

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
    <Link href={href} title={label} className="group relative flex justify-center">
      <div
        className="relative w-12 h-12 flex items-center justify-center transition-all duration-200"
        style={{
          borderRadius: active ? '30%' : '50%',
          background: active ? 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent3))' : 'var(--sat-hover)',
          color: active ? '#fff' : 'var(--sat-muted)',
          boxShadow: active ? '0 4px 18px var(--sat-accent-glow)' : 'none',
        }}
        onMouseEnter={(e) => {
          if (!active) {
            (e.currentTarget as HTMLDivElement).style.borderRadius = '30%';
            (e.currentTarget as HTMLDivElement).style.color = '#fff';
            (e.currentTarget as HTMLDivElement).style.background = 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent3))';
          }
        }}
        onMouseLeave={(e) => {
          if (!active) {
            (e.currentTarget as HTMLDivElement).style.borderRadius = '50%';
            (e.currentTarget as HTMLDivElement).style.color = 'var(--sat-muted)';
            (e.currentTarget as HTMLDivElement).style.background = 'var(--sat-hover)';
          }
        }}
      >
        {children}
        {badge && badge > 0 ? (
          <span
            className="absolute -bottom-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black flex items-center justify-center text-white"
            style={{ background: 'var(--sat-dnd)', border: '2px solid var(--sat-sidebar)' }}
          >
            {badge > 99 ? '99+' : badge}
          </span>
        ) : null}
      </div>
      {/* Tooltip */}
      <div
        className="pointer-events-none absolute left-16 z-50 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-150"
        style={{ top: '50%', transform: 'translateY(-50%)' }}
      >
        <div
          className="absolute -left-1 w-2 h-2 rotate-45"
          style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}
        />
        <span
          className="relative px-3 py-1.5 text-xs font-bold whitespace-nowrap rounded-lg"
          style={{ background: 'var(--sat-surface)', color: 'var(--sat-text)', border: '1px solid var(--sat-border-2)' }}
        >
          {label}
        </span>
      </div>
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
// pour que « Communautés » tienne entier jusqu'à 320 px
function MobileTab({ href, label, active, badge, children }: {
  href: string; label: string; active: boolean; badge?: number; children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="flex-[1_1_auto] flex flex-col items-center justify-center gap-0.5 py-2 px-0.5 text-[10px] font-semibold tracking-tight whitespace-nowrap"
      style={{ color: active ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
    >
      <span className="relative">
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
  const avatarGradient = profile?.avatarColor || 'from-[#C17629] to-[#D48E45]';

  return (
    <div className="flex flex-col md:flex-row h-dvh overflow-hidden">

      {/* ── Colonne 1 : Nav latérale (72px) ── */}
      <aside
        className="hidden md:flex flex-col items-center py-3 gap-1.5 flex-shrink-0 overflow-y-auto scrollbar-none"
        style={{ width: 72, background: 'var(--sat-sidebar)', borderRight: '1px solid var(--sat-border)' }}
      >
        {/* Logo Saturn */}
        <Link href="/chat" title="Saturn" className="group flex items-center justify-center mb-1">
          <SaturnLogo size={64} tone="auto" glow />
        </Link>

        {/* Séparateur */}
        <div className="w-8 h-px my-1" style={{ background: 'var(--sat-border-2)' }} />

        {/* Navigation */}
        <NavIcon href="/communities" label="Communautés" active={pathname.startsWith('/communities')}>
          <HomeIcon size={22} />
        </NavIcon>

        <div className="w-8 h-px my-0.5" style={{ background: 'var(--sat-border-2)' }} />

        <NavIcon href="/chat" label="Messages" active={pathname.startsWith('/chat')} badge={totalUnread}>
          <ChatIcon size={22} />
        </NavIcon>

        <NavIcon href="/friends" label="Amis" active={pathname.startsWith('/friends')} badge={friendRequestsBadge}>
          <UsersIcon size={22} />
        </NavIcon>

        <NavIcon href="/calls" label="Appels" active={pathname.startsWith('/calls')} badge={missedCallsBadge}>
          <PhoneIcon size={22} />
        </NavIcon>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Bell notifications */}
        <div ref={notifRef} className="relative flex justify-center">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            title="Activité"
            className="relative w-12 h-12 flex items-center justify-center transition-all duration-200"
            style={{
              borderRadius: notifOpen ? '30%' : '50%',
              background: notifOpen ? 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent3))' : 'var(--sat-hover)',
              color: notifOpen ? '#fff' : 'var(--sat-muted)',
            }}
            onMouseEnter={(e) => { if (!notifOpen) { (e.currentTarget).style.borderRadius = '30%'; (e.currentTarget).style.color = '#fff'; (e.currentTarget).style.background = 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent3))'; } }}
            onMouseLeave={(e) => { if (!notifOpen) { (e.currentTarget).style.borderRadius = '50%'; (e.currentTarget).style.color = 'var(--sat-muted)'; (e.currentTarget).style.background = 'var(--sat-hover)'; } }}
          >
            <BellIcon size={22} />
            {unreadCount > 0 && (
              <span className="absolute -bottom-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black flex items-center justify-center text-white"
                style={{ background: '#EF4444', border: '2px solid var(--sat-sidebar)' }}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
          {notifOpen && <ActivityPanel onClose={() => setNotifOpen(false)} />}
        </div>

        <div className="w-8 h-px mb-1 mt-1" style={{ background: 'var(--sat-border-2)' }} />

        {/* Avatar utilisateur */}
        <Link href="/profile" title="Profil" className="group relative flex justify-center">
          <div
            className="relative w-10 h-10 rounded-full overflow-hidden flex items-center justify-center text-sm font-black transition-all duration-200"
            style={{
              boxShadow: pathname.startsWith('/profile')
                ? '0 0 0 2px var(--sat-accent), 0 0 0 4px var(--sat-sidebar)'
                : '0 0 0 2px var(--sat-border-2)',
              background: !profile?.image ? undefined : undefined,
            }}
          >
            {profile?.image ? (
              <img src={mediaUrl(profile.image)} alt="avatar" className="w-full h-full object-cover sat-avatar-bg" />
            ) : (
              <div className={`w-full h-full flex items-center justify-center bg-gradient-to-br ${avatarGradient}`}>
                {initial}
              </div>
            )}
          </div>
          {/* Status online indicator */}
          <span
            className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full"
            style={{ background: 'var(--sat-online)', border: '2px solid var(--sat-sidebar)' }}
          />
        </Link>
      </aside>

      {/* ── Contenu principal ── */}
      <main className="flex-1 flex overflow-hidden min-h-0">
        {children}
      </main>

      {/* ── Barre de navigation du bas (téléphone) ── */}
      {!mobileNavHidden && (
        <nav
          className="md:hidden flex items-stretch justify-around flex-shrink-0"
          style={{
            background: 'var(--sat-sidebar)',
            borderTop: '1px solid var(--sat-border)',
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
        >
          <MobileTab href="/communities" label="Communautés" active={pathname.startsWith('/communities')}>
            <HomeIcon size={22} />
          </MobileTab>
          <MobileTab href="/chat" label="Messages" active={pathname.startsWith('/chat')} badge={totalUnread}>
            <ChatIcon size={22} />
          </MobileTab>
          <MobileTab href="/friends" label="Amis" active={pathname.startsWith('/friends')} badge={friendRequestsBadge}>
            <UsersIcon size={22} />
          </MobileTab>
          <MobileTab href="/calls" label="Appels" active={pathname.startsWith('/calls')} badge={missedCallsBadge}>
            <PhoneIcon size={22} />
          </MobileTab>
          <div ref={notifRefMobile} className="flex-[1_1_auto] flex">
            <button
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Activité"
              className="flex-[1_1_auto] flex flex-col items-center justify-center gap-0.5 py-2 px-0.5 text-[10px] font-semibold tracking-tight whitespace-nowrap"
              style={{ color: notifOpen ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
            >
              <span className="relative">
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
            className="flex-[1_1_auto] flex flex-col items-center justify-center gap-0.5 py-2 px-0.5 text-[10px] font-semibold tracking-tight whitespace-nowrap"
            style={{ color: pathname.startsWith('/profile') ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
          >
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
