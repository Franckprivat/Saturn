'use client';

import {
  Bell, BookOpen, CalendarDays, Crown, Flag, Hash, Inbox, LogOut, Megaphone, Settings,
  Shield, ShieldCheck, UserPlus, Users, Volume2, type LucideIcon,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { mediaUrl } from '@/lib/media';
import { usePresenceStore } from '@/store/presenceStore';
import {
  can, ROLE_LABELS, type Channel, type CommunityDetail, type CommunityRole,
} from '@/store/communityStore';
import { MobileBackButton } from '@/components/layout/MobileBackButton';
import { CommunityAvatar, cn } from './CommunityUI';
import './community-motion.css';

export type SettingsSection =
  | 'general' | 'roles' | 'members' | 'invites' | 'requests' | 'reports' | 'bans' | 'audit' | 'danger';

function dn(u: { nickname?: string | null; email?: string | null } | null | undefined) {
  return u?.nickname?.trim() || u?.email?.split('@')[0] || 'Inconnu';
}

/**
 * Accueil d'une communauté (« Vue d'ensemble ») : qui elle est, ses règles,
 * ses chiffres, son équipe, et les raccourcis utiles selon le rôle.
 * Inspiré de l'accueil d'une communauté WhatsApp et du guide d'un serveur
 * Discord, avec la présentation en blocs arrondis de Saturn.
 */
export function CommunityOverview({ detail, currentUserId, onBack, onInvite, onOpenSettings, onOpenChannel, onOpenMember, onReport, onLeave }: {
  detail: CommunityDetail;
  currentUserId?: string;
  onBack?: () => void;
  onInvite: () => void;
  onOpenSettings: (section?: SettingsSection) => void;
  onOpenChannel: (ch: Channel) => void;
  onOpenMember: (userId: string) => void;
  onReport: () => void;
  onLeave: () => void;
}) {
  const online = usePresenceStore((s) => s.onlineUserIds);
  const allChannels = [...detail.categories.flatMap((c) => c.channels), ...detail.channels];
  const textCount = allChannels.filter((c) => c.type === 'TEXT').length;
  const voiceCount = allChannels.filter((c) => c.type === 'VOICE').length;
  const announcements = allChannels.filter((c) => c.announcement);
  const onlineCount = detail.members.filter((m) => online.has(m.user.id) || m.user.id === currentUserId).length;
  const staff = detail.members.filter((m) => m.role !== 'MEMBER')
    .sort((a, b) => rank(b.role) - rank(a.role));
  const rules = (detail.rules ?? '').split('\n').map((r) => r.trim()).filter(Boolean);
  const isStaff = detail.myRole !== 'MEMBER';
  const created = detail.createdAt
    ? new Date(detail.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;
  const me = detail.members.find((m) => m.user.id === currentUserId);
  const mutedUntil = me?.mutedUntil ? new Date(me.mutedUntil) : null;

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[var(--sat-main)]">
      {/* Barre du haut (téléphone : retour vers la liste des salons) */}
      <div className="h-14 md:h-12 pl-3 pr-14 md:px-6 flex items-center gap-2.5 flex-shrink-0 border-b border-[var(--sat-border)]">
        {onBack && <MobileBackButton onClick={onBack} label="Retour aux salons" />}
        <BookOpen size={17} className="text-[var(--sat-faint)]" />
        <span className="font-bold text-[15px] text-[var(--sat-text)]">Vue d’ensemble</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 md:px-8 py-6 md:py-10 space-y-8 sat-c-stagger">
          {/* ── En-tête ── */}
          <section className="relative rounded-[28px] overflow-hidden border border-[var(--sat-border)] bg-[var(--sat-surface)]">
            <div className="h-28 md:h-36 relative"
              style={{ background: detail.image ? undefined : 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))' }}>
              {detail.image && (
                <img src={mediaUrl(detail.image)} alt="" className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-80" />
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/10" />
            </div>
            <div className="px-5 md:px-8 pb-6 -mt-10 relative">
              <CommunityAvatar name={detail.name} image={detail.image} size={84} className="ring-4 ring-[var(--sat-surface)] shadow-lg" />
              <div className="mt-4 flex flex-col md:flex-row md:items-end gap-5 md:gap-6">
                <div className="flex-1 min-w-0">
                  <h1 className="text-2xl font-bold text-[var(--sat-text)] truncate">{detail.name}</h1>
                  {detail.description && (
                    <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--sat-muted)]">{detail.description}</p>
                  )}
                  <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--sat-muted)]">
                    <span className="inline-flex items-center gap-1.5"><Users size={15} /> {detail.members.length} membre{detail.members.length > 1 ? 's' : ''}</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[var(--sat-online)]" /> {onlineCount} en ligne</span>
                    <span className="inline-flex items-center gap-1.5"><Shield size={15} /> {ROLE_LABELS[detail.myRole]}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  {can(detail, 'invite') && (
                    <ActionButton icon={UserPlus} label="Inviter" primary onClick={onInvite} />
                  )}
                  <ActionButton icon={Settings} label={isStaff ? 'Réglages' : 'Infos'} onClick={() => onOpenSettings(isStaff ? 'general' : undefined)} />
                </div>
              </div>
            </div>
          </section>

          {mutedUntil && mutedUntil > new Date() && (
            <div className="rounded-2xl px-5 py-4 flex items-center gap-3 border border-[rgba(245,158,11,0.35)] bg-[rgba(245,158,11,0.10)]">
              <Bell size={18} className="text-[var(--sat-accent)]" />
              <p className="text-sm text-[var(--sat-text)]">
                L’équipe t’a rendu muet jusqu’à {mutedUntil.toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}. Tu peux lire, mais pas écrire.
              </p>
            </div>
          )}

          {/* ── À traiter (équipe) ── */}
          {isStaff && ((detail.pendingRequests ?? 0) > 0 || (detail.openReports ?? 0) > 0) && (
            <section>
              <SectionTitle>À traiter</SectionTitle>
              <div className="grid sm:grid-cols-2 gap-3">
                {(detail.pendingRequests ?? 0) > 0 && (
                  <TodoCard icon={Inbox} count={detail.pendingRequests!} label="demande(s) d’adhésion" onClick={() => onOpenSettings('requests')} />
                )}
                {(detail.openReports ?? 0) > 0 && (
                  <TodoCard icon={Flag} count={detail.openReports!} label="signalement(s) à examiner" danger onClick={() => onOpenSettings('reports')} />
                )}
              </div>
            </section>
          )}

          {/* ── Chiffres ── */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat icon={Users} value={detail.members.length} label="Membres" />
            <Stat icon={Hash} value={textCount} label="Salons écrits" />
            <Stat icon={Volume2} value={voiceCount} label="Salons vocaux" />
            <Stat icon={CalendarDays} value={created ?? '—'} label="Créée le" small />
          </section>

          {/* ── Annonces ── */}
          {announcements.length > 0 && (
            <section>
              <SectionTitle>Annonces</SectionTitle>
              <div className="grid gap-3">
                {announcements.map((ch) => (
                  <button key={ch.id} onClick={() => onOpenChannel(ch)}
                    className="sat-c-lift sat-c-press w-full flex items-center gap-4 px-5 py-4 rounded-2xl text-left border border-[var(--sat-border)] bg-[var(--sat-surface)]">
                    <span className="w-11 h-11 rounded-2xl flex items-center justify-center bg-[var(--sat-active)] text-[var(--sat-accent)]"><Megaphone size={20} /></span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold text-[var(--sat-text)]">{ch.name}</span>
                      <span className="block text-sm text-[var(--sat-muted)] truncate">{ch.topic || 'Seule l’équipe écrit ici'}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* ── Règles ── */}
          <section>
            <SectionTitle action={detail.myRole === 'OWNER' || detail.myRole === 'ADMIN'
              ? <button onClick={() => onOpenSettings('general')} className="text-xs font-bold text-[var(--sat-accent)] hover:underline">Modifier</button>
              : undefined}>Règles</SectionTitle>
            {rules.length ? (
              <ol className="rounded-3xl border border-[var(--sat-border)] bg-[var(--sat-surface)] divide-y divide-[var(--sat-border)]">
                {rules.map((rule, i) => (
                  <li key={i} className="flex gap-4 px-5 py-4">
                    <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 bg-[var(--sat-active)] text-[var(--sat-accent)]">{i + 1}</span>
                    <span className="text-[15px] leading-relaxed text-[var(--sat-text)] pt-0.5">{rule}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="rounded-3xl border border-dashed border-[var(--sat-border-2)] px-5 py-5 text-sm text-[var(--sat-muted)]">
                Pas encore de règles.{detail.myRole === 'OWNER' || detail.myRole === 'ADMIN' ? ' Ajoute-les dans les réglages pour que chacun sache à quoi s’attendre.' : ''}
              </p>
            )}
          </section>

          {/* ── Équipe ── */}
          <section>
            <SectionTitle>Équipe</SectionTitle>
            <div className="grid sm:grid-cols-2 gap-3">
              {staff.map((m) => (
                <button key={m.id} onClick={() => onOpenMember(m.user.id)}
                  className="sat-c-lift sat-c-press flex items-center gap-3.5 px-4 py-3.5 rounded-2xl text-left border border-[var(--sat-border)] bg-[var(--sat-surface)]">
                  <div className="relative">
                    <Avatar user={m.user} size="sm" className="w-11 h-11" />
                    {(online.has(m.user.id) || m.user.id === currentUserId) && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[var(--sat-online)] ring-2 ring-[var(--sat-surface)]" />
                    )}
                  </div>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-[var(--sat-text)] truncate">{dn(m.user)}{m.user.id === currentUserId ? ' (toi)' : ''}</span>
                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--sat-muted)]">
                      <RoleIcon role={m.role} /> {ROLE_LABELS[m.role]}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* ── Bas de page ── */}
          <section className="flex flex-wrap gap-3 pt-2 pb-6">
            <ActionButton icon={Flag} label="Signaler la communauté" subtle onClick={onReport} />
            {detail.myRole !== 'OWNER' && <ActionButton icon={LogOut} label="Quitter" danger onClick={onLeave} />}
          </section>
        </div>
      </div>
    </div>
  );
}

function rank(role: CommunityRole) {
  return { OWNER: 3, ADMIN: 2, MODERATOR: 1, MEMBER: 0 }[role];
}

export function RoleIcon({ role, size = 13 }: { role: CommunityRole; size?: number }) {
  if (role === 'OWNER') return <Crown size={size} className="text-[var(--sat-accent)]" />;
  if (role === 'ADMIN') return <ShieldCheck size={size} className="text-[var(--sat-accent)]" />;
  if (role === 'MODERATOR') return <Shield size={size} className="text-[#0F7A4E]" />;
  return null;
}

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3 px-1">
      <h2 className="text-[12px] font-bold uppercase tracking-widest text-[var(--sat-muted)]">{children}</h2>
      {action}
    </div>
  );
}

function Stat({ icon: Icon, value, label, small }: { icon: LucideIcon; value: number | string; label: string; small?: boolean }) {
  return (
    <div className="rounded-2xl px-4 py-4 border border-[var(--sat-border)] bg-[var(--sat-surface)]">
      <Icon size={18} className="text-[var(--sat-accent)]" />
      <p className={cn('mt-2.5 font-bold text-[var(--sat-text)]', small ? 'text-sm leading-snug' : 'text-2xl')}>{value}</p>
      <p className="text-xs text-[var(--sat-muted)] mt-0.5">{label}</p>
    </div>
  );
}

function TodoCard({ icon: Icon, count, label, danger, onClick }: { icon: LucideIcon; count: number; label: string; danger?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="sat-c-lift sat-c-press flex items-center gap-4 px-5 py-4 rounded-2xl text-left border border-[var(--sat-border)] bg-[var(--sat-surface)]">
      <span className={cn('w-11 h-11 rounded-2xl flex items-center justify-center', danger ? 'bg-[rgba(239,68,68,0.12)] text-[#B3261E]' : 'bg-[var(--sat-active)] text-[var(--sat-accent)]')}>
        <Icon size={20} />
      </span>
      <span className="text-sm text-[var(--sat-text)]"><b className="text-lg mr-1">{count}</b>{label}</span>
    </button>
  );
}

export function ActionButton({ icon: Icon, label, onClick, primary, danger, subtle }: {
  icon: LucideIcon; label: string; onClick: () => void; primary?: boolean; danger?: boolean; subtle?: boolean;
}) {
  return (
    <button onClick={onClick}
      className={cn(
        'sat-c-press inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-sm font-bold transition',
        primary && 'bg-[var(--sat-accent)] text-white hover:opacity-90 shadow-sm',
        danger && 'bg-[rgba(239,68,68,0.10)] text-[#B3261E] hover:bg-[rgba(239,68,68,0.16)]',
        subtle && 'bg-transparent text-[var(--sat-muted)] hover:bg-[var(--sat-hover)] hover:text-[var(--sat-text)]',
        !primary && !danger && !subtle && 'bg-[var(--sat-hover)] text-[var(--sat-text)] hover:bg-[var(--sat-active)]',
      )}>
      <Icon size={17} strokeWidth={2.1} />
      {label}
    </button>
  );
}
