'use client';

import { useEffect, useState } from 'react';
import {
  Ban, BellOff, Bell, Check, Crown, Flag, MessageCircle, UserMinus, X, type LucideIcon,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Avatar } from '@/components/ui/Avatar';
import { usePresenceStore } from '@/store/presenceStore';
import {
  can, roleRank, ROLE_LABELS, type CommunityDetail, type CommunityRole,
} from '@/store/communityStore';
import { RoleIcon } from './CommunityOverview';
import { cn } from './CommunityUI';
import './community-motion.css';

interface MemberProfile {
  role: CommunityRole;
  joinedAt: string;
  mutedUntil?: string | null;
  user: { id: string; nickname?: string | null; firstName?: string | null; lastName?: string | null; image?: string | null; avatarColor?: string | null; bio?: string | null; createdAt?: string };
  invitedBy?: { id: string; nickname?: string | null } | null;
  viaLinkLabel?: string | null;
}

export const MUTE_DURATIONS = [
  { minutes: 10, label: '10 min' },
  { minutes: 60, label: '1 h' },
  { minutes: 24 * 60, label: '24 h' },
  { minutes: 7 * 24 * 60, label: '7 jours' },
];

function dn(u: { nickname?: string | null } | null | undefined) {
  return u?.nickname?.trim() || 'Inconnu';
}

/**
 * Fiche d'un membre : identité, rôle, arrivée et parrain, puis les actions
 * permises par les autorisations de la communauté. Les actions lourdes
 * (exclure, bannir, transférer) passent par une confirmation du parent.
 */
export function MemberCard({ detail, userId, currentUserId, onClose, onMessage, onSetRole, onMute, onKick, onBan, onReport, onTransfer }: {
  detail: CommunityDetail;
  userId: string;
  currentUserId?: string;
  onClose: () => void;
  onMessage: (userId: string) => void;
  onSetRole: (userId: string, role: CommunityRole) => Promise<void> | void;
  onMute: (userId: string, minutes: number) => Promise<void> | void;
  onKick: (userId: string) => void;
  onBan: (userId: string) => void;
  onReport: (userId: string) => void;
  onTransfer: (userId: string) => void;
}) {
  const entry = detail.members.find((m) => m.user.id === userId);
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [showMute, setShowMute] = useState(false);
  const online = usePresenceStore((s) => s.onlineUserIds.has(userId));

  useEffect(() => {
    let alive = true;
    api.get(`/communities/${detail.id}/members/${userId}`)
      .then((r) => { if (alive) setProfile(r.data); })
      .catch(() => {});
    return () => { alive = false; };
  }, [detail.id, userId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!entry) return null;
  const role = entry.role;
  const isMe = userId === currentUserId;
  const outranks = roleRank(detail.myRole) > roleRank(role);
  const canRole = !isMe && outranks && can(detail, 'promote');
  const canMute = !isMe && outranks && can(detail, 'mute');
  const canKick = !isMe && outranks && can(detail, 'kick');
  const canBan = !isMe && outranks && can(detail, 'ban');
  const mutedUntil = entry.mutedUntil ? new Date(entry.mutedUntil) : null;
  const isMuted = !!mutedUntil && mutedUntil > new Date();
  const fullName = [profile?.user.firstName, profile?.user.lastName].filter(Boolean).join(' ');
  const joined = new Date(entry.joinedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const roles: CommunityRole[] = (['ADMIN', 'MODERATOR', 'MEMBER'] as CommunityRole[])
    .filter((r) => detail.myRole === 'OWNER' || roleRank(r) < roleRank(detail.myRole));

  return (
    <div className="fixed inset-0 z-[9985] flex items-end md:items-center justify-center md:p-4 sat-c-fade"
      style={{ background: 'rgba(0,0,0,0.42)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Fiche de ${dn(entry.user)}`}
        className="sat-c-pop w-full md:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[28px] md:rounded-[28px] shadow-2xl bg-[var(--sat-surface)] border border-[var(--sat-border-2)]"
        onClick={(e) => e.stopPropagation()}>
        {/* Bandeau + avatar */}
        <div className="relative h-24" style={{ background: entry.user.avatarColor || 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))', opacity: 0.9 }}>
          <button onClick={onClose} aria-label="Fermer"
            className="sat-c-press absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center bg-black/20 text-white hover:bg-black/30">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 pb-6 -mt-12">
          <div className="relative inline-block">
            <Avatar user={entry.user} size="lg" className="w-24 h-24 ring-4 ring-[var(--sat-surface)]" />
            {(online || isMe) && <span className="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full bg-[var(--sat-online)] ring-4 ring-[var(--sat-surface)]" />}
          </div>
          <h2 className="mt-3 text-xl font-bold text-[var(--sat-text)]">{dn(entry.user)}{isMe && <span className="text-[var(--sat-faint)] font-medium"> (toi)</span>}</h2>
          {fullName && fullName !== dn(entry.user) && <p className="text-sm text-[var(--sat-muted)]">{fullName}</p>}

          <div className="mt-3 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[var(--sat-hover)] text-[var(--sat-text)]">
              <RoleIcon role={role} /> {ROLE_LABELS[role]}
            </span>
            {isMuted && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[rgba(245,158,11,0.14)] text-[#B45309]">
                <BellOff size={13} /> Muet jusqu’à {mutedUntil!.toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>

          {profile?.user.bio && <p className="mt-4 text-[15px] leading-relaxed text-[var(--sat-text)]">{profile.user.bio}</p>}

          <dl className="mt-5 rounded-2xl border border-[var(--sat-border)] divide-y divide-[var(--sat-border)]">
            <Info label="Membre depuis" value={joined} />
            {profile?.invitedBy && (
              <Info label="Invité par" value={`${dn(profile.invitedBy)}${profile.viaLinkLabel ? ` · ${profile.viaLinkLabel}` : ''}`} />
            )}
          </dl>

          {/* Actions principales */}
          {!isMe && (
            <div className="mt-5 grid grid-cols-2 gap-3">
              <BigButton icon={MessageCircle} label="Message" primary onClick={() => onMessage(userId)} />
              <BigButton icon={Flag} label="Signaler" onClick={() => onReport(userId)} />
            </div>
          )}

          {/* Rôle */}
          {canRole && (
            <section className="mt-6">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--sat-muted)] mb-2.5 px-1">Rôle</p>
              <div className="flex flex-wrap gap-2.5">
                {roles.map((r) => (
                  <button key={r} onClick={() => onSetRole(userId, r)}
                    className={cn('sat-c-press inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold border transition',
                      role === r ? 'border-[var(--sat-accent)] bg-[var(--sat-active)] text-[var(--sat-accent)]' : 'border-[var(--sat-border)] text-[var(--sat-text)] hover:bg-[var(--sat-hover)]')}>
                    {role === r && <Check size={15} strokeWidth={2.6} />} {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Modération */}
          {(canMute || canKick || canBan || (detail.myRole === 'OWNER' && !isMe)) && (
            <section className="mt-6">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--sat-muted)] mb-2.5 px-1">Modération</p>
              <div className="rounded-2xl border border-[var(--sat-border)] overflow-hidden">
                {canMute && (isMuted ? (
                  <ListAction icon={Bell} label="Lever la sourdine" onClick={() => onMute(userId, 0)} />
                ) : (
                  <>
                    <ListAction icon={BellOff} label="Rendre muet…" hint="Peut lire, mais plus écrire" onClick={() => setShowMute((v) => !v)} />
                    {showMute && (
                      <div className="sat-c-rise flex flex-wrap gap-2 px-4 pb-4 pt-1">
                        {MUTE_DURATIONS.map((d) => (
                          <button key={d.minutes} onClick={() => { setShowMute(false); void onMute(userId, d.minutes); }}
                            className="sat-c-press px-4 py-2 rounded-full text-sm font-semibold bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-[var(--sat-text)]">
                            {d.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ))}
                {detail.myRole === 'OWNER' && !isMe && (
                  <ListAction icon={Crown} label="Transférer la propriété" hint="Tu deviendras admin" onClick={() => onTransfer(userId)} />
                )}
                {canKick && <ListAction icon={UserMinus} label="Exclure" hint="Pourra revenir avec une invitation" danger onClick={() => onKick(userId)} />}
                {canBan && <ListAction icon={Ban} label="Bannir" hint="Ne pourra plus revenir" danger onClick={() => onBan(userId)} />}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <dt className="text-sm text-[var(--sat-muted)]">{label}</dt>
      <dd className="text-sm font-medium text-[var(--sat-text)] text-right truncate">{value}</dd>
    </div>
  );
}

function BigButton({ icon: Icon, label, onClick, primary }: { icon: LucideIcon; label: string; onClick: () => void; primary?: boolean }) {
  return (
    <button onClick={onClick}
      className={cn('sat-c-press flex items-center justify-center gap-2 py-3 rounded-full text-sm font-bold transition',
        primary ? 'bg-[var(--sat-accent)] text-white hover:opacity-90' : 'bg-[var(--sat-hover)] text-[var(--sat-text)] hover:bg-[var(--sat-active)]')}>
      <Icon size={17} strokeWidth={2.1} /> {label}
    </button>
  );
}

function ListAction({ icon: Icon, label, hint, danger, onClick }: { icon: LucideIcon; label: string; hint?: string; danger?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="w-full flex items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--sat-hover)] border-b border-[var(--sat-border)] last:border-b-0">
      <Icon size={19} strokeWidth={1.9} className={danger ? 'text-[#B3261E]' : 'text-[var(--sat-text)]'} />
      <span className="flex-1 min-w-0">
        <span className={cn('block text-[15px] font-medium', danger ? 'text-[#B3261E]' : 'text-[var(--sat-text)]')}>{label}</span>
        {hint && <span className="block text-xs text-[var(--sat-muted)]">{hint}</span>}
      </span>
    </button>
  );
}
