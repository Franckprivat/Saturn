'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { mediaUrl } from '@/lib/media';
import { Avatar } from '@/components/Avatar';
import { BellIcon, CheckIcon, HomeIcon, PhoneIcon, UsersIcon, VideoIcon } from '@/components/Icons';
import { useActivityStore } from '@/store/activityStore';
import { useNotificationStore, type AppNotification } from '@/store/notificationStore';
import { useBadgeStore } from '@/store/badgeStore';
import { useCallStore } from '@/store/callStore';

/**
 * Types de notifications déjà représentés ailleurs : les messages ont leur
 * badge « Messages », et les demandes en attente viennent du serveur (section
 * « À traiter »), donc on ne les répète pas dans « Récent ».
 */
const HIDDEN_FROM_RECENT = new Set(['message', 'friend_request', 'community_invite', 'join_request']);

export function recentOf(list: AppNotification[]) {
  return list.filter((n) => !HIDDEN_FROM_RECENT.has(n.type));
}

function relative(iso: string) {
  const d = new Date(iso);
  const min = Math.floor((Date.now() - d.getTime()) / 60000);
  if (min < 1) return "À l'instant";
  if (min < 60) return `Il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Il y a ${h} h`;
  if (h < 48) return 'Hier';
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

function SectionTitle({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <div className="px-4 pt-3 pb-1.5 flex items-center gap-2">
      <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: 'var(--sat-faint)' }}>{children}</span>
      {count ? (
        <span className="min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black flex items-center justify-center text-white"
          style={{ background: 'var(--sat-dnd)' }}>{count}</span>
      ) : null}
    </div>
  );
}

function CommunityThumb({ image }: { image?: string | null }) {
  return image ? (
    <img src={mediaUrl(image)} alt="" loading="lazy" className="w-10 h-10 rounded-xl object-cover flex-shrink-0" />
  ) : (
    <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
      style={{ background: 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))' }}>
      <HomeIcon size={18} style={{ color: '#fff' }} />
    </div>
  );
}

function Row({ left, title, body, time, children }: {
  left: React.ReactNode; title: React.ReactNode; body?: React.ReactNode; time?: string; children?: React.ReactNode;
}) {
  return (
    <div className="mx-2 mb-1.5 rounded-xl p-3" style={{ border: '1px solid var(--sat-border)' }}>
      <div className="flex gap-3">
        <div className="flex-shrink-0">{left}</div>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold leading-snug" style={{ color: 'var(--sat-text)' }}>{title}</p>
          {body && <p className="text-[11px] mt-0.5 line-clamp-2" style={{ color: 'var(--sat-muted)' }}>{body}</p>}
          {time && <p className="text-[10px] mt-1" style={{ color: 'var(--sat-faint)' }}>{time}</p>}
        </div>
      </div>
      {children && <div className="flex gap-2 mt-2.5">{children}</div>}
    </div>
  );
}

function Btn({ kind, onClick, disabled, children }: {
  kind: 'yes' | 'no' | 'soft'; onClick: () => void; disabled?: boolean; children: React.ReactNode;
}) {
  const style =
    kind === 'yes' ? { background: 'var(--sat-accent)', color: '#fff' }
      : kind === 'no' ? { background: 'rgba(239,68,68,0.1)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.25)' }
        : { background: 'var(--sat-hover)', color: 'var(--sat-accent)' };
  return (
    <button onClick={onClick} disabled={disabled}
      className="flex-1 py-1.5 rounded-lg text-xs font-bold transition hover:opacity-85 disabled:opacity-60 flex items-center justify-center gap-1.5"
      style={style}>
      {children}
    </button>
  );
}

const nameOf = (u?: { nickname?: string | null } | null) => u?.nickname || 'Quelqu’un';

/** La cloche : centre d'activité (à traiter, appels manqués, récent). */
export function ActivityPanel({ onClose, mobile = false }: { onClose: () => void; mobile?: boolean }) {
  const router = useRouter();
  const { friendRequests, invites, joinRequests, missedCalls, loaded, drop, refresh } = useActivityStore();
  const { notifications, markAllRead, remove, clearAll } = useNotificationStore();
  const startCall = useCallStore((s) => s.startCall);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, string>>({});
  const recent = recentOf(notifications);

  useEffect(() => { markAllRead(); void refresh(); }, []);

  const go = (href: string) => { router.push(href); onClose(); };

  /** Exécute une action, affiche un court retour, puis retire la ligne. */
  const act = async (key: string, kind: 'friend' | 'invite' | 'join', id: string,
    call: () => Promise<unknown>, doneLabel: string, after?: () => void) => {
    setBusy(key);
    try {
      await call();
      setDone((d) => ({ ...d, [key]: doneLabel }));
      setTimeout(() => {
        drop(kind, id);
        if (kind === 'friend') void useBadgeStore.getState().refreshFriendRequests();
        after?.();
      }, 700);
    } catch {
      setDone((d) => ({ ...d, [key]: 'Déjà traité ou expiré' }));
      setTimeout(() => drop(kind, id), 1200);
    } finally {
      setBusy(null);
    }
  };

  const pending = friendRequests.length + invites.length + joinRequests.length;
  const empty = loaded && pending === 0 && missedCalls.length === 0 && recent.length === 0;

  const doneLine = (key: string) => done[key] ? (
    <p className="flex-1 text-[11px] font-semibold text-center py-1" style={{ color: 'var(--sat-online)' }}>{done[key]}</p>
  ) : null;

  return (
    <div
      className={mobile
        ? 'fixed left-2 right-2 z-50 rounded-2xl shadow-2xl overflow-hidden'
        // fixed : la barre latérale défile (overflow), un panneau absolu y serait coupé
        : 'fixed left-[84px] bottom-3 z-50 w-[340px] rounded-2xl shadow-2xl overflow-hidden'}
      style={{
        ...(mobile ? { bottom: 'calc(64px + env(safe-area-inset-bottom))' } : {}),
        background: 'var(--sat-surface)',
        border: '1px solid var(--sat-border-2)',
        maxHeight: mobile ? '72dvh' : '80vh',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div className="px-4 py-3 flex items-center justify-between flex-shrink-0" style={{ borderBottom: '1px solid var(--sat-border)' }}>
        <div>
          <p className="font-bold text-sm" style={{ color: 'var(--sat-text)' }}>Activité</p>
          <p className="text-[11px]" style={{ color: 'var(--sat-faint)' }}>
            {pending > 0 ? `${pending} demande${pending > 1 ? 's' : ''} en attente de ta réponse` : 'Ce qui se passe autour de toi'}
          </p>
        </div>
      </div>

      <div className="overflow-y-auto flex-1 pb-2">
        {empty && (
          <div className="flex flex-col items-center justify-center py-10 gap-3 px-6 text-center">
            <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'var(--sat-hover)' }}>
              <BellIcon size={22} strokeWidth={1.5} style={{ color: 'var(--sat-faint)' }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: 'var(--sat-text)' }}>Tout est à jour</p>
            <p className="text-xs" style={{ color: 'var(--sat-faint)' }}>
              Les demandes d&apos;amis, invitations, demandes d&apos;adhésion et appels manqués apparaîtront ici.
            </p>
          </div>
        )}

        {pending > 0 && <SectionTitle count={pending}>À traiter</SectionTitle>}

        {friendRequests.map((f) => {
          const key = `f-${f.id}`;
          return (
            <Row key={key}
              left={<Avatar user={f.requester} size="md" />}
              title={<>{nameOf(f.requester)} <span style={{ color: 'var(--sat-muted)', fontWeight: 500 }}>veut devenir ton ami</span></>}
              time={relative(f.createdAt)}>
              {doneLine(key) ?? <>
                <Btn kind="no" disabled={busy === key}
                  onClick={() => act(key, 'friend', f.id, () => api.post(`/friends/requests/${f.id}/decline`), 'Demande refusée')}>Refuser</Btn>
                <Btn kind="yes" disabled={busy === key}
                  onClick={() => act(key, 'friend', f.id, () => api.post(`/friends/requests/${f.id}/accept`), '✓ Vous êtes amis')}>
                  {busy === key ? '…' : 'Accepter'}
                </Btn>
              </>}
            </Row>
          );
        })}

        {invites.map((i) => {
          const key = `i-${i.id}`;
          return (
            <Row key={key}
              left={<CommunityThumb image={i.community.image} />}
              title={<>{nameOf(i.inviter)} <span style={{ color: 'var(--sat-muted)', fontWeight: 500 }}>t&apos;invite dans</span> {i.community.name}</>}
              body={i.message || (i.community._count ? `${i.community._count.members} membre${i.community._count.members > 1 ? 's' : ''}` : undefined)}
              time={relative(i.createdAt)}>
              {doneLine(key) ?? <>
                <Btn kind="no" disabled={busy === key}
                  onClick={() => act(key, 'invite', i.id, () => api.post(`/community-invitations/${i.id}/decline`), 'Invitation refusée')}>Refuser</Btn>
                <Btn kind="yes" disabled={busy === key}
                  onClick={() => act(key, 'invite', i.id, () => api.post(`/community-invitations/${i.id}/accept`), '✓ Communauté rejointe',
                    () => go(`/communities/${i.community.id}`))}>
                  {busy === key ? '…' : 'Rejoindre'}
                </Btn>
              </>}
            </Row>
          );
        })}

        {joinRequests.map((j) => {
          const key = `j-${j.id}`;
          const base = `/communities/${j.community.id}/join-requests/${j.id}`;
          return (
            <Row key={key}
              left={<Avatar user={j.user} size="md" />}
              title={<>{nameOf(j.user)} <span style={{ color: 'var(--sat-muted)', fontWeight: 500 }}>demande à rejoindre</span> {j.community.name}</>}
              body={j.message || undefined}
              time={relative(j.createdAt)}>
              {doneLine(key) ?? <>
                <Btn kind="no" disabled={busy === key}
                  onClick={() => act(key, 'join', j.id, () => api.post(`${base}/reject`), 'Demande refusée')}>Refuser</Btn>
                <Btn kind="yes" disabled={busy === key}
                  onClick={() => act(key, 'join', j.id, () => api.post(`${base}/approve`), '✓ Membre ajouté')}>
                  {busy === key ? '…' : 'Approuver'}
                </Btn>
              </>}
            </Row>
          );
        })}

        {missedCalls.length > 0 && (
          <>
            <SectionTitle>Appels manqués</SectionTitle>
            {missedCalls.map((c) => (
              <Row key={`c-${c.id}`}
                left={<Avatar user={{ nickname: c.withNickname, email: c.withName, image: c.withImage }} size="md" />}
                title={<span style={{ color: '#EF4444' }}>{c.withNickname || c.withName}</span>}
                body={<span className="inline-flex items-center gap-1">
                  {c.type === 'video' ? <VideoIcon size={11} /> : <PhoneIcon size={11} />}
                  {c.type === 'video' ? 'Appel vidéo manqué' : 'Appel vocal manqué'}
                </span>}
                time={relative(c.timestamp)}>
                {c.conversationId && (
                  <Btn kind="soft" onClick={() => {
                    startCall({ conversationId: c.conversationId!, callType: c.type, peerName: c.withNickname || c.withName, peerImage: c.withImage });
                    drop('call', c.id);
                    onClose();
                  }}>
                    <PhoneIcon size={12} /> Rappeler
                  </Btn>
                )}
                <Btn kind="soft" onClick={() => go('/calls')}>Journal d&apos;appels</Btn>
              </Row>
            ))}
          </>
        )}

        {recent.length > 0 && (
          <>
            <div className="flex items-center justify-between pr-4">
              <SectionTitle>Récent</SectionTitle>
              <button onClick={clearAll} className="text-[11px] font-semibold pt-2 transition hover:opacity-70" style={{ color: 'var(--sat-faint)' }}>
                Effacer
              </button>
            </div>
            {recent.map((n) => (
              <div key={n.id} className="group mx-2 mb-1 rounded-xl flex gap-3 p-2.5 cursor-pointer transition"
                onClick={() => n.href && go(n.href)}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--sat-hover)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}>
                {n.image ? (
                  <img src={mediaUrl(n.image)} alt="" loading="lazy" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                ) : (
                  <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'var(--sat-hover)' }}>
                    {n.type.startsWith('friend')
                      ? <UsersIcon size={16} style={{ color: 'var(--sat-muted)' }} />
                      : n.type.includes('approved') || n.type.includes('accepted')
                        ? <CheckIcon size={16} style={{ color: 'var(--sat-online)' }} />
                        : <HomeIcon size={16} style={{ color: 'var(--sat-muted)' }} />}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-semibold truncate" style={{ color: 'var(--sat-text)' }}>{n.title}</p>
                  <p className="text-[11px] line-clamp-2" style={{ color: 'var(--sat-muted)' }}>{n.body}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: 'var(--sat-faint)' }}>{relative(n.timestamp)}</p>
                </div>
                <button aria-label="Retirer" onClick={(e) => { e.stopPropagation(); remove(n.id); }}
                  className="w-5 h-5 flex items-center justify-center flex-shrink-0 md:opacity-0 group-hover:opacity-100 transition"
                  style={{ color: 'var(--sat-faint)' }}>✕</button>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
