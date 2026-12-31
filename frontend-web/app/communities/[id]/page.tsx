'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { mediaUrl } from '@/lib/media';
import { authClient } from '@/lib/auth-client';
import { useChatSocket } from '@/hooks/useChatSocket';
import { useVoiceChannel } from '@/hooks/useVoiceChannel';
import {
  useCommunityStore, canManage, canAdmin, ROLE_LABELS, ROLE_COLORS,
  type CommunityDetail, type Channel, type CommunityRole,
  type CommunityMemberEntry,
} from '@/store/communityStore';
import { Avatar } from '@/components/Avatar';
import { PageLoader } from '@/components/Spinner';
import { toast } from '@/components/Toast';
import { ChannelChat } from '@/components/communities/ChannelChat';
import { CreateCommunityModal } from '@/components/communities/CreateCommunityModal';
import { InvitePeopleModal } from '@/components/communities/InvitePeopleModal';
import { CommunityManageModal } from '@/components/communities/CommunityManageModal';
import { MicIcon, MicOffIcon, PhoneOffIcon, SpeakerIcon } from '@/components/Icons';
import type { ChatUser } from '@/store/chatStore';
import { apiErrorMessage } from '@/lib/errors';
import { MobileBackButton } from '@/components/MobileBackButton';
import { cx } from '@/components/chat/utils';
import { useHideMobileNav } from '@/store/mobileNavStore';
import { IconSwap } from '@/components/IconSwap';
import { SidePanelFrame } from '@/components/SidePanelFrame';
import {
  Check, ChevronDown, FolderPlus, Hash, HeadphoneOff, Headphones, LogOut, MessageCircle, Plus,
  Settings, ShieldCheck, Trash2, UserMinus, UserPlus, Users, Ban, X,
} from 'lucide-react';
import { ConfirmDialog, PromptDialog } from '@/components/communities/CommunityUI';

type ConfirmState = { title: string; text?: string; label: string; danger?: boolean; run: () => Promise<void> | void };
type PromptState = { title: string; label?: string; placeholder?: string; confirmLabel: string; required?: boolean; run: (v: string) => Promise<void> | void };

type MemberUser = CommunityMemberEntry['user'];

function dn(u: { nickname?: string | null; email?: string | null } | null | undefined) {
  if (!u) return 'Inconnu';
  return u.nickname?.trim() || u.email?.split('@')[0] || 'Inconnu';
}
const RANK: Record<CommunityRole, number> = { OWNER: 3, ADMIN: 2, MODERATOR: 1, MEMBER: 0 };

export default function CommunityPage() {
  const params = useParams();
  const router = useRouter();
  const communityId = params?.id as string;
  const socket = useChatSocket();
  const { communities, setCommunities } = useCommunityStore();

  const [currentUser, setCurrentUser] = useState<{ id: string } | null>(null);
  const [detail, setDetail] = useState<CommunityDetail | null>(null);
  // Communauté dont le chargement initial est terminé (loading dérivé, pas de setState dans l'effet)
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const loading = loadedId !== communityId;
  const [currentChannel, setCurrentChannel] = useState<Channel | null>(null);
  // Liste des membres ouverte d'office sur grand écran, fermée sur téléphone et tablette
  const [showMembers, setShowMembers] = useState(
    () => typeof window === 'undefined' || window.matchMedia('(min-width: 1280px)').matches,
  );
  // Téléphone : liste des salons, ou salon ouvert en plein écran
  // (lié à la communauté : changer de communauté ramène à la liste des salons)
  const [mobileMainFor, setMobileMainFor] = useState<string | null>(null);
  const mobileShowMain = mobileMainFor === communityId;
  const setMobileShowMain = (show: boolean) => setMobileMainFor(show ? communityId : null);
  useHideMobileNav(mobileShowMain);
  const [voiceUsers, setVoiceUsers] = useState<Record<string, string[]>>({});
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [addChannel, setAddChannel] = useState<null | { categoryId: string | null }>(null);
  const [memberMenu, setMemberMenu] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [friends, setFriends] = useState<ChatUser[]>([]);
  // Fenêtres de confirmation et de saisie (à la place de window.confirm / window.prompt)
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [promptState, setPromptState] = useState<PromptState | null>(null);

  const voice = useVoiceChannel(socket);

  // ── Chargement ──
  useEffect(() => {
    authClient.getSession().then(({ data }) => { if (data?.user) setCurrentUser(data.user); }).catch(() => {});
    api.get('/communities').then((r) => setCommunities(r.data))
      .catch((err) => toast(apiErrorMessage(err, 'Chargement des communautés impossible'), 'error'));
    api.get('/friends').then((r) => setFriends(r.data))
      .catch((err) => toast(apiErrorMessage(err, 'Chargement des amis impossible'), 'error'));
  }, []);

  const loadDetail = useCallback(async () => {
    try {
      const res = await api.get(`/communities/${communityId}`);
      setDetail(res.data);
      return res.data as CommunityDetail;
    } catch { router.push('/communities'); return null; }
  }, [communityId, router]);

  useEffect(() => {
    const init = async () => {
      const d = await loadDetail();
      if (d) {
        const firstText = [...d.categories.flatMap((c) => c.channels), ...d.channels].find((ch) => ch.type === 'TEXT');
        setCurrentChannel(firstText ?? null);
      }
      setLoadedId(communityId);
    };
    void init();
  }, [communityId]);

  // ── Socket : présence de la communauté + état vocal ──
  // (messages, réactions et éditions sont gérés par le pont global dans AppShell)
  useEffect(() => {
    if (!socket || !communityId) return;
    const onVoiceState = ({ channelId, users }: { channelId: string; users: string[] }) => setVoiceUsers((prev) => ({ ...prev, [channelId]: users }));
    socket.on('voice_state', onVoiceState);

    // Rejoindre la room de la communauté et récupérer l'occupation vocale actuelle
    const joinCommunity = () => {
      socket.emit('join_community', { communityId }, (res?: { voiceStates?: Record<string, string[]> }) => {
        if (res?.voiceStates) setVoiceUsers((prev) => ({ ...prev, ...res.voiceStates }));
      });
    };
    joinCommunity();
    socket.on('connect', joinCommunity); // re-join après reconnexion

    return () => {
      socket.off('voice_state', onVoiceState);
      socket.off('connect', joinCommunity);
    };
  }, [socket, communityId]);

  const myRole = detail?.myRole ?? 'MEMBER';
  const userById = useMemo(() => {
    const m: Record<string, MemberUser> = {};
    detail?.members.forEach((mem) => { m[mem.user.id] = mem.user; });
    return m;
  }, [detail]);

  // ── Actions ──
  const selectChannel = (ch: Channel) => {
    setMobileShowMain(true);
    if (ch.type === 'VOICE') {
      voice.join(ch.id);
      setCurrentChannel(ch);
    } else {
      setCurrentChannel(ch);
    }
  };

  const openInvite = () => { setSettingsOpen(false); setShowInvite(true); };

  const leaveCommunity = () => setConfirmState({
    title: 'Quitter la communauté ?',
    text: `Tu ne verras plus les salons de « ${detail?.name ?? ''} ». Tu pourras revenir avec une invitation.`,
    label: 'Quitter',
    danger: true,
    run: doLeave,
  });
  const doLeave = async () => {
    try {
      await api.post(`/communities/${communityId}/leave`);
      router.push('/communities');
    } catch (err) {
      toast(apiErrorMessage(err, 'Impossible de quitter la communauté'), 'error');
    }
  };

  const deleteCommunity = () => setConfirmState({
    title: 'Supprimer la communauté ?',
    text: `« ${detail?.name ?? ''} », ses salons et tous leurs messages seront supprimés pour tout le monde. C'est définitif.`,
    label: 'Supprimer',
    danger: true,
    run: doDelete,
  });
  const doDelete = async () => {
    try {
      await api.delete(`/communities/${communityId}`);
      router.push('/communities');
    } catch (err) {
      toast(apiErrorMessage(err, 'Suppression impossible'), 'error');
    }
  };

  const createChannel = async (name: string, type: 'TEXT' | 'VOICE', categoryId: string | null) => {
    if (!name.trim()) return;
    await api.post(`/communities/${communityId}/channels`, { name: name.trim(), type, categoryId: categoryId ?? undefined })
      .then((r) => setDetail(r.data)).catch(() => toast('Erreur', 'error'));
    setAddChannel(null);
  };

  const addCategory = () => setPromptState({
    title: 'Nouvelle catégorie',
    label: 'Nom de la catégorie',
    placeholder: 'Ex. Projets',
    confirmLabel: 'Créer',
    run: async (name) => {
      await api.post(`/communities/${communityId}/categories`, { name }).then((r) => setDetail(r.data))
        .catch((err) => toast(apiErrorMessage(err, 'Création de la catégorie impossible'), 'error'));
      setPromptState(null);
    },
  });

  const deleteChannel = (ch: Channel) => setConfirmState({
    title: `Supprimer « ${ch.name} » ?`,
    text: ch.type === 'TEXT' ? 'Le salon et tous ses messages seront supprimés pour tout le monde.' : 'Le salon vocal sera supprimé pour tout le monde.',
    label: 'Supprimer',
    danger: true,
    run: async () => {
      await api.delete(`/communities/${communityId}/channels/${ch.id}`).then((r) => setDetail(r.data))
        .catch((err) => toast(apiErrorMessage(err, 'Suppression du salon impossible'), 'error'));
      if (currentChannel?.id === ch.id) setCurrentChannel(null);
      setConfirmState(null);
    },
  });

  const setMemberRole = async (userId: string, role: CommunityRole) => {
    await api.patch(`/communities/${communityId}/members/${userId}/role`, { role }).then((r) => setDetail(r.data)).catch(() => toast('Action refusée', 'error'));
    setMemberMenu(null);
  };
  const kickMember = (userId: string) => {
    setMemberMenu(null);
    setConfirmState({
      title: `Exclure ${dn(userById[userId])} ?`,
      text: 'Ce membre quitte la communauté. Il pourra revenir avec une nouvelle invitation.',
      label: 'Exclure',
      danger: true,
      run: async () => {
        await api.delete(`/communities/${communityId}/members/${userId}`).then(loadDetail).catch(() => toast('Action refusée', 'error'));
        setConfirmState(null);
      },
    });
  };

  const banMember = (userId: string) => {
    setMemberMenu(null);
    setPromptState({
      title: `Bannir ${dn(userById[userId])} ?`,
      label: 'Raison (facultative)',
      placeholder: 'Visible dans le journal de la communauté',
      confirmLabel: 'Bannir',
      required: false,
      run: async (reason) => {
        await api.post(`/communities/${communityId}/bans`, { userId, reason: reason || undefined })
          .then(loadDetail).catch(() => toast('Action refusée', 'error'));
        setPromptState(null);
      },
    });
  };

  /** Ouvre (ou crée) la conversation privée avec un membre. */
  const messageMember = async (userId: string) => {
    setMemberMenu(null);
    try {
      const res = await api.post('/conversations/dm', { userId });
      router.push(`/chat?conversationId=${res.data.id}`);
    } catch (err) {
      toast(apiErrorMessage(err, 'Impossible d\'ouvrir la conversation'), 'error');
    }
  };

  if (loading) return <PageLoader label="Chargement de la communauté..." />;
  if (!detail) return null;

  const orphanChannels = detail.channels;
  const membersByRole = (['OWNER', 'ADMIN', 'MODERATOR', 'MEMBER'] as CommunityRole[])
    .map((role) => ({ role, list: detail.members.filter((m) => m.role === role) }))
    .filter((g) => g.list.length > 0);

  return (
    <div className="relative flex flex-1 overflow-hidden min-w-0" style={{ color: 'var(--sat-text)' }}>

      {/* ── Rail serveurs ── */}
      <div className={cx('flex-col items-center py-3 gap-2 flex-shrink-0 overflow-y-auto scrollbar-none', mobileShowMain ? 'hidden md:flex' : 'flex')}
        style={{ width: 64, background: 'var(--sat-void)', borderRight: '1px solid var(--sat-border)' }}>
        {communities.map((c) => {
          const active = c.id === communityId;
          return (
            <button key={c.id} onClick={() => router.push(`/communities/${c.id}`)} title={c.name}
              className="relative w-11 h-11 rounded-2xl flex items-center justify-center text-sm font-bold overflow-hidden transition-all text-white flex-shrink-0"
              style={{ background: c.image ? 'transparent' : 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))', borderRadius: active ? '32%' : '50%', boxShadow: active ? '0 0 0 2px var(--sat-accent)' : 'none' }}>
              {c.image ? <img src={mediaUrl(c.image)} className="w-full h-full object-cover" alt="" /> : c.name.charAt(0).toUpperCase()}
            </button>
          );
        })}
        <button onClick={() => setShowCreate(true)} title="Ajouter une communauté"
          className="w-11 h-11 rounded-full flex items-center justify-center text-xl flex-shrink-0 transition"
          style={{ background: 'var(--sat-hover)', color: 'var(--sat-accent)' }}><Plus size={20} /></button>
      </div>

      {/* ── Sidebar salons ── */}
      <div className={cx('flex-col min-w-0 flex-1 md:flex-none md:w-60 md:flex-shrink-0', mobileShowMain ? 'hidden md:flex' : 'flex')} style={{ background: 'var(--sat-panel)', borderRight: '1px solid var(--sat-border)' }}>
        {/* Header communauté */}
        <div className="relative">
          <button onClick={() => setSettingsOpen((v) => !v)}
            className="w-full h-12 px-4 flex items-center justify-between transition"
            style={{ borderBottom: '1px solid var(--sat-border)' }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--sat-hover)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}>
            <span className="font-bold text-[15px] truncate" style={{ color: 'var(--sat-text)' }}>{detail.name}</span>
            <ChevronDown size={18} className="transition-transform flex-shrink-0" style={{ color: 'var(--sat-muted)', transform: settingsOpen ? 'rotate(180deg)' : 'none' }} />
          </button>
          {settingsOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setSettingsOpen(false)} />
              <div className="absolute top-12 left-2 right-2 z-30 rounded-2xl py-1.5 shadow-xl"
                style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}>
                <MenuItem icon={UserPlus} label="Inviter des gens" accent onClick={openInvite} />
                {canManage(myRole) && (
                  <MenuItem icon={ShieldCheck} label="Invitations et demandes" onClick={() => { setSettingsOpen(false); setShowManage(true); }} />
                )}
                {canManage(myRole) && (
                  <MenuItem icon={Plus} label="Créer un salon" onClick={() => { setSettingsOpen(false); setAddChannel({ categoryId: null }); }} />
                )}
                {canAdmin(myRole) && (
                  <MenuItem icon={FolderPlus} label="Créer une catégorie" onClick={() => { setSettingsOpen(false); addCategory(); }} />
                )}
                <MenuItem icon={Settings} label={canAdmin(myRole) ? 'Paramètres' : 'À propos'} onClick={() => { setSettingsOpen(false); setShowSettings(true); }} />
                {myRole !== 'OWNER' && (
                  <>
                    <div className="h-px my-1.5 mx-3" style={{ background: 'var(--sat-border)' }} />
                    <MenuItem icon={LogOut} label="Quitter la communauté" danger onClick={() => { setSettingsOpen(false); leaveCommunity(); }} />
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Liste salons */}
        <div className="flex-1 overflow-y-auto py-3 px-2 space-y-3">
          {detail.categories.map((cat) => (
            <div key={cat.id}>
              <div className="flex items-center justify-between px-2 mb-1 group">
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--sat-muted)' }}>{cat.name}</span>
                {canManage(myRole) && (
                  <button onClick={() => setAddChannel({ categoryId: cat.id })} title="Ajouter un salon"
                    className="md:opacity-0 md:group-hover:opacity-100 transition" style={{ color: 'var(--sat-muted)' }}><Plus size={15} /></button>
                )}
              </div>
              {cat.channels.map((ch) => (
                <ChannelRow key={ch.id} ch={ch} active={currentChannel?.id === ch.id}
                  voiceUsers={voiceUsers[ch.id] ?? []} userById={userById}
                  canManage={canManage(myRole)} onSelect={() => selectChannel(ch)} onDelete={() => deleteChannel(ch)} />
              ))}
            </div>
          ))}

          {orphanChannels.length > 0 && (
            <div>
              {orphanChannels.map((ch) => (
                <ChannelRow key={ch.id} ch={ch} active={currentChannel?.id === ch.id}
                  voiceUsers={voiceUsers[ch.id] ?? []} userById={userById}
                  canManage={canManage(myRole)} onSelect={() => selectChannel(ch)} onDelete={() => deleteChannel(ch)} />
              ))}
            </div>
          )}

          {canAdmin(myRole) && (
            <button onClick={addCategory} className="w-full flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold uppercase tracking-wider transition hover:opacity-80" style={{ color: 'var(--sat-faint)' }}>
              <FolderPlus size={14} /> Catégorie
            </button>
          )}
        </div>

        {/* Barre vocale (si connecté) */}
        {voice.activeChannelId && (
          <div className="px-3 py-2.5 flex items-center gap-2" style={{ borderTop: '1px solid var(--sat-border)', background: 'var(--sat-surface)' }}>
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0 transition-transform" style={{ background: 'var(--sat-online)', transform: voice.selfSpeaking ? 'scale(1.4)' : 'scale(1)', boxShadow: voice.selfSpeaking ? '0 0 0 3px rgba(34,197,94,0.3)' : 'none' }} />
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold" style={{ color: 'var(--sat-online)' }}>{voice.selfSpeaking ? 'Tu parles…' : 'Vocal connecté'}</p>
              <p className="text-[10px] truncate" style={{ color: 'var(--sat-muted)' }}>
                {[...detail.categories.flatMap((c) => c.channels), ...detail.channels].find((c) => c.id === voice.activeChannelId)?.name}
              </p>
            </div>
            <button onClick={voice.toggleMute} title={voice.selfMuted ? 'Activer le micro' : 'Couper le micro'}
              className="w-8 h-8 rounded-lg flex items-center justify-center transition"
              style={{ background: voice.selfMuted ? 'rgba(239,68,68,0.12)' : 'var(--sat-hover)', color: voice.selfMuted ? '#EF4444' : 'var(--sat-text)' }}>
              <IconSwap active={voice.selfMuted} on={<MicOffIcon size={16} />} off={<MicIcon size={16} />} />
            </button>
            <button onClick={voice.toggleDeafen} title={voice.deafened ? 'Réactiver le son' : 'Se rendre sourd'}
              className="w-8 h-8 rounded-lg flex items-center justify-center transition"
              style={{ background: voice.deafened ? 'rgba(239,68,68,0.12)' : 'var(--sat-hover)', color: voice.deafened ? '#EF4444' : 'var(--sat-text)' }}>
              <IconSwap active={voice.deafened} on={<HeadphoneOff size={16} />} off={<Headphones size={16} />} />
            </button>
            <button onClick={voice.leave} title="Se déconnecter"
              className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(239,68,68,0.12)', color: '#EF4444' }}>
              <PhoneOffIcon size={16} />
            </button>
          </div>
        )}
      </div>

      {/* ── Zone principale ── */}
      <div className={cx('flex-1 min-w-0', mobileShowMain ? 'flex' : 'hidden md:flex')}>
      {currentChannel?.type === 'VOICE' ? (
        <VoiceStage channel={currentChannel} voice={voice} userById={userById} currentUserId={currentUser?.id} onBack={() => setMobileShowMain(false)} />
      ) : currentChannel?.conversationId ? (
        <ChannelChat conversationId={currentChannel.conversationId} channelName={currentChannel.name} socket={socket} currentUser={currentUser} onBack={() => setMobileShowMain(false)} />
      ) : (
        <div className="flex-1 flex items-center justify-center" style={{ background: 'var(--sat-main)' }}>
          <p className="text-sm" style={{ color: 'var(--sat-muted)' }}>Sélectionne un salon pour commencer</p>
        </div>
      )}
      </div>

      {/* Toggle membres */}
      <button onClick={() => setShowMembers((v) => !v)} title="Membres"
        className={cx('absolute top-2.5 md:top-1.5 right-3 z-20 w-9 h-9 rounded-lg items-center justify-center transition', mobileShowMain ? 'flex' : 'hidden md:flex')}
        style={{ background: showMembers ? 'var(--sat-active)' : 'var(--sat-hover)', color: 'var(--sat-text)' }}>
        <Users size={17} />
      </button>

      {/* ── Membres ── */}
      {showMembers && (
        <SidePanelFrame onClose={() => setShowMembers(false)}>
        <div className="fixed inset-0 z-30 md:static md:z-auto flex flex-col flex-shrink-0 overflow-y-auto w-full md:w-[220px]" style={{ background: 'var(--sat-panel)', borderLeft: '1px solid var(--sat-border)' }}>
          <div className="h-14 md:h-12 px-4 flex items-center justify-between gap-2 flex-shrink-0" style={{ borderBottom: '1px solid var(--sat-border)' }}>
            <MobileBackButton onClick={() => setShowMembers(false)} label="Fermer la liste des membres" />
            <span className="flex-1 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--sat-muted)' }}>Membres — {detail.members.length}</span>
            {canAdmin(myRole) && (
              <button onClick={openInvite} title="Inviter des membres" aria-label="Inviter des membres"
                className="w-6 h-6 rounded flex items-center justify-center transition font-bold text-sm"
                style={{ color: 'var(--sat-muted)', background: 'var(--sat-hover)' }}
                onMouseEnter={(e) => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.background = 'var(--sat-accent)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--sat-muted)'; e.currentTarget.style.background = 'var(--sat-hover)'; }}>
                <UserPlus size={14} />
              </button>
            )}
          </div>
          <div className="flex-1 px-2 py-3 space-y-4">
            {membersByRole.map(({ role, list }) => (
              <div key={role}>
                <p className="px-2 mb-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: ROLE_COLORS[role] }}>
                  {ROLE_LABELS[role]} — {list.length}
                </p>
                {list.map((mem) => {
                  const isMe = mem.user.id === currentUser?.id;
                  const canActOn = canManage(myRole) && RANK[myRole] > RANK[mem.role] && !isMe;
                  const open = memberMenu === mem.user.id;
                  return (
                    <div key={mem.id} className="relative">
                      <button onClick={() => !isMe && setMemberMenu(open ? null : mem.user.id)}
                        disabled={isMe}
                        className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl transition text-left hover:bg-[var(--sat-hover)] disabled:hover:bg-transparent disabled:cursor-default"
                        style={{ background: open ? 'var(--sat-hover)' : undefined }}>
                        <Avatar user={mem.user} size="xs" className="w-8 h-8" />
                        <span className="flex-1 min-w-0 text-sm font-medium truncate" style={{ color: 'var(--sat-text)' }}>
                          {dn(mem.user)}{isMe && <span style={{ color: 'var(--sat-faint)' }}> (toi)</span>}
                        </span>
                      </button>
                      {open && !isMe && (
                        <>
                          <div className="fixed inset-0 z-20" onClick={() => setMemberMenu(null)} />
                          <div className="absolute right-2 top-10 z-30 rounded-2xl py-1.5 shadow-xl w-52" style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}>
                            <MenuItem icon={MessageCircle} label="Envoyer un message" accent onClick={() => messageMember(mem.user.id)} />
                            {canActOn && canAdmin(myRole) && (
                              <>
                                <div className="h-px my-1.5 mx-3" style={{ background: 'var(--sat-border)' }} />
                                <p className="px-3 pt-0.5 pb-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--sat-faint)' }}>Rôle</p>
                                {(['ADMIN', 'MODERATOR', 'MEMBER'] as CommunityRole[]).filter((r) => myRole === 'OWNER' || RANK[r] < RANK[myRole]).map((r) => (
                                  <button key={r} onClick={() => setMemberRole(mem.user.id, r)}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 text-sm transition hover:bg-[var(--sat-hover)]"
                                    style={{ color: mem.role === r ? 'var(--sat-accent)' : 'var(--sat-text)' }}>
                                    <span className="w-4 flex justify-center">{mem.role === r && <Check size={15} strokeWidth={2.4} />}</span>
                                    {ROLE_LABELS[r]}
                                  </button>
                                ))}
                              </>
                            )}
                            {canActOn && (
                              <>
                                <div className="h-px my-1.5 mx-3" style={{ background: 'var(--sat-border)' }} />
                                <MenuItem icon={UserMinus} label="Exclure" danger onClick={() => kickMember(mem.user.id)} />
                                {canAdmin(myRole) && <MenuItem icon={Ban} label="Bannir" danger onClick={() => banMember(mem.user.id)} />}
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        </SidePanelFrame>
      )}

      {/* Modale ajout salon */}
      {addChannel && (
        <AddChannelModal categoryId={addChannel.categoryId} onClose={() => setAddChannel(null)} onCreate={createChannel} />
      )}
      {showCreate && (
        <CreateCommunityModal onClose={() => setShowCreate(false)} onCreated={(id) => { setShowCreate(false); router.push(`/communities/${id}`); }} />
      )}
      {showInvite && (
        <InvitePeopleModal
          communityId={communityId}
          communityName={detail.name}
          friends={friends}
          existingIds={detail.members.map((m) => m.user.id)}
          onClose={() => setShowInvite(false)}
        />
      )}
      {showManage && (
        <CommunityManageModal
          communityId={communityId}
          communityName={detail.name}
          onClose={() => { setShowManage(false); loadDetail(); }}
        />
      )}
      {showSettings && (
        <CommunitySettingsModal
          detail={detail}
          myRole={myRole}
          communityId={communityId}
          onClose={() => setShowSettings(false)}
          onUpdated={loadDetail}
          onLeave={leaveCommunity}
          onDelete={deleteCommunity}
        />
      )}
      {confirmState && (
        <ConfirmDialog title={confirmState.title} text={confirmState.text} confirmLabel={confirmState.label} danger={confirmState.danger}
          onConfirm={confirmState.run} onClose={() => setConfirmState(null)} />
      )}
      {promptState && (
        <PromptDialog title={promptState.title} label={promptState.label} placeholder={promptState.placeholder}
          confirmLabel={promptState.confirmLabel} required={promptState.required}
          onSubmit={promptState.run} onClose={() => setPromptState(null)} />
      )}
    </div>
  );
}

// ── Entrée de menu ──
function MenuItem({ icon: Icon, label, onClick, accent, danger }: {
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; label: string; onClick: () => void; accent?: boolean; danger?: boolean;
}) {
  return (
    <button onClick={onClick}
      className="w-full text-left px-3 py-2 text-sm font-medium flex items-center gap-2.5 transition hover:bg-[var(--sat-hover)]"
      style={{ color: danger ? '#EF4444' : accent ? 'var(--sat-accent)' : 'var(--sat-text)' }}>
      <Icon size={17} strokeWidth={2} />
      {label}
    </button>
  );
}

// ── Ligne de salon ──
function ChannelRow({ ch, active, voiceUsers, userById, canManage, onSelect, onDelete }: {
  ch: Channel; active: boolean; voiceUsers: string[]; userById: Record<string, MemberUser>;
  canManage: boolean; onSelect: () => void; onDelete: () => void;
}) {
  return (
    <div>
      <div className="group flex items-center gap-1.5 px-2 py-1.5 rounded-lg transition cursor-pointer"
        onClick={onSelect}
        style={{ background: active ? 'var(--sat-active)' : 'transparent', color: active ? 'var(--sat-text)' : 'var(--sat-muted)' }}
        onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = 'var(--sat-hover)'; }}
        onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}>
        <span className="flex-shrink-0" style={{ color: 'var(--sat-faint)' }}>
          {ch.type === 'VOICE'
            ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" /></svg>
            : <Hash size={16} />}
        </span>
        <span className="flex-1 text-sm font-medium truncate">{ch.name}</span>
        {canManage && (
          <button aria-label="Supprimer le salon" title="Supprimer le salon" onClick={(e) => { e.stopPropagation(); onDelete(); }} className="md:opacity-0 md:group-hover:opacity-100 transition hover:text-[#EF4444]" style={{ color: 'var(--sat-faint)' }}><Trash2 size={14} /></button>
        )}
      </div>
      {/* Présence vocale */}
      {ch.type === 'VOICE' && voiceUsers.length > 0 && (
        <div className="ml-6 mt-0.5 space-y-0.5">
          {voiceUsers.map((uid) => {
            const u = userById[uid];
            return (
              <div key={uid} className="flex items-center gap-2 px-1 py-0.5">
                <Avatar user={u || { id: uid }} size="xs" className="w-5 h-5" />
                <span className="text-[11px] truncate" style={{ color: 'var(--sat-muted)' }}>{dn(u)}</span>
                <span style={{ color: 'var(--sat-online)' }}><SpeakerIcon size={11} /></span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Stage vocal ──
function VoiceStage({ channel, voice, userById, currentUserId, onBack }: {
  channel: Channel; voice: ReturnType<typeof useVoiceChannel>; userById: Record<string, MemberUser>; currentUserId?: string;
  onBack?: () => void;
}) {
  const connected = voice.activeChannelId === channel.id;
  const peerList = Object.values(voice.peers);
  const tiles = [
    ...(connected ? [{ userId: currentUserId || 'me', muted: voice.selfMuted, speaking: voice.selfSpeaking, self: true }] : []),
    ...peerList.map((p) => ({ userId: p.userId, muted: p.muted, speaking: p.speaking, self: false })),
  ];

  return (
    <div className="flex-1 flex flex-col min-w-0" style={{ background: 'var(--sat-main)' }}>
      <div className="h-14 md:h-12 pl-3 pr-14 md:px-4 flex items-center gap-2 flex-shrink-0" style={{ borderBottom: '1px solid var(--sat-border)' }}>
        {onBack && <MobileBackButton onClick={onBack} label="Retour aux salons" />}
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--sat-faint)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" /></svg>
        <span className="font-bold text-[15px]" style={{ color: 'var(--sat-text)' }}>{channel.name}</span>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-6 p-4 md:p-8 overflow-y-auto" style={{ background: 'var(--sat-void)' }}>
        {!connected ? (
          <div className="text-center">
            <div className="w-20 h-20 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ background: 'var(--sat-surface)', color: 'var(--sat-muted)' }}><SpeakerIcon size={34} /></div>
            <p className="font-bold text-lg" style={{ color: 'var(--sat-text)' }}>Salon vocal — {channel.name}</p>
            <p className="text-sm mt-1 mb-5" style={{ color: 'var(--sat-muted)' }}>Rejoins le salon pour discuter en vocal.</p>
            <button onClick={() => voice.join(channel.id)} disabled={voice.connecting}
              className="px-6 py-3 rounded-xl font-bold text-white transition hover:opacity-90 inline-flex items-center gap-2"
              style={{ background: 'var(--sat-online)' }}>
              {voice.connecting ? 'Connexion...' : <><MicIcon size={18} /> Rejoindre le vocal</>}
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-5 justify-center">
              {tiles.map((t) => {
                const u: Partial<MemberUser> | undefined = t.self ? (userById[currentUserId ?? ""] ?? { id: currentUserId }) : userById[t.userId];
                return (
                  <div key={t.userId} className="flex flex-col items-center gap-2">
                    <div className="relative w-24 h-24 rounded-2xl flex items-center justify-center transition-all duration-150"
                      style={{
                        background: 'var(--sat-surface)',
                        border: `3px solid ${t.speaking ? 'var(--sat-online)' : 'transparent'}`,
                        boxShadow: t.speaking ? '0 0 0 3px rgba(34,197,94,0.25)' : 'none',
                      }}>
                      <Avatar user={u || { id: t.userId }} size="lg" className="w-16 h-16" />
                      {t.muted && <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full flex items-center justify-center text-white" style={{ background: '#EF4444' }}><MicOffIcon size={13} /></span>}
                    </div>
                    <span className="text-sm font-medium" style={{ color: 'var(--sat-text)' }}>
                      {t.self ? 'Toi' : dn(u)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-3">
              <button aria-label={voice.selfMuted ? 'Réactiver le micro' : 'Couper le micro'} onClick={voice.toggleMute}
                className="w-14 h-14 rounded-full flex items-center justify-center transition"
                style={{ background: voice.selfMuted ? '#EF4444' : 'var(--sat-surface)', color: voice.selfMuted ? '#fff' : 'var(--sat-text)' }}>
                <IconSwap active={voice.selfMuted} on={<MicOffIcon size={22} />} off={<MicIcon size={22} />} />
              </button>
              <button aria-label="Quitter le salon vocal" onClick={voice.leave} className="w-14 h-14 rounded-full flex items-center justify-center text-white" style={{ background: '#EF4444' }}><PhoneOffIcon size={24} /></button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Modale paramètres communauté ──
function CommunitySettingsModal({ detail, myRole, communityId, onClose, onUpdated, onLeave, onDelete }: {
  detail: CommunityDetail; myRole: CommunityRole; communityId: string;
  onClose: () => void; onUpdated: () => void; onLeave: () => void; onDelete: () => void;
}) {
  const [name, setName] = useState(detail.name);
  const [description, setDescription] = useState(detail.description || '');
  const [image, setImage] = useState(detail.image || '');
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'danger'>('overview');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/upload', fd);
      setImage(res.data.url);
    } catch { toast('Erreur lors de l\'upload', 'error'); }
    setUploadingImg(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.patch(`/communities/${communityId}`, { name: name.trim(), description: description.trim() || null, image: image || null });
      onUpdated();
      onClose();
    } catch { toast('Erreur lors de la sauvegarde', 'error'); }
    setSaving(false);
  };

  return (
    <div className="modal modal-open fixed inset-0 z-[9990] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)' }} onClick={onClose}>
      <div className="modal-box p-0 max-h-none w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl"
        style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}
        onClick={(e) => e.stopPropagation()}>

        {/* Banner / image de la communauté */}
        <div className="relative h-24 overflow-hidden"
          style={{ background: image ? 'transparent' : 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))' }}>
          {image && <img src={mediaUrl(image)} alt="" className="w-full h-full object-cover" />}
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.3)' }}>
            {canAdmin(myRole) && (
              <button onClick={() => fileRef.current?.click()}
                disabled={uploadingImg}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white transition hover:opacity-90"
                style={{ background: 'rgba(0,0,0,0.5)', border: '1.5px solid rgba(255,255,255,0.4)' }}>
                {uploadingImg ? 'Upload...' : image ? 'Changer l\'image' : 'Ajouter une image'}
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
        </div>

        {/* Tabs */}
        <div className="flex" style={{ borderBottom: '1px solid var(--sat-border)' }}>
          {(['overview', 'danger'] as const).map((t) => (
            <button key={t} onClick={() => setActiveTab(t)}
              className="px-5 py-3 text-sm font-semibold transition"
              style={{ color: activeTab === t ? 'var(--sat-accent)' : 'var(--sat-muted)', borderBottom: activeTab === t ? '2px solid var(--sat-accent)' : '2px solid transparent' }}>
              {t === 'overview' ? 'Vue d\'ensemble' : 'Danger'}
            </button>
          ))}
          <div className="flex-1" />
          <button aria-label="Fermer" onClick={onClose} className="w-10 h-10 m-1 flex items-center justify-center rounded-lg transition"
            style={{ color: 'var(--sat-faint)', background: 'var(--sat-hover)' }}><X size={16} /></button>
        </div>

        <div className="p-5">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* Infos */}
              <div className="flex items-center gap-4 mb-2">
                <div className="w-12 h-12 rounded-2xl overflow-hidden flex-shrink-0 flex items-center justify-center font-bold text-xl text-white"
                  style={{ background: image ? 'transparent' : 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))' }}>
                  {image ? <img src={mediaUrl(image)} alt="" className="w-full h-full object-cover" /> : detail.name.charAt(0)}
                </div>
                <div>
                  <p className="font-bold text-base" style={{ color: 'var(--sat-text)' }}>{detail.name}</p>
                  <p className="text-xs" style={{ color: 'var(--sat-muted)' }}>{detail.members.length} membre{detail.members.length !== 1 ? 's' : ''}</p>
                </div>
              </div>

              {canAdmin(myRole) ? (
                <>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: 'var(--sat-muted)' }}>Nom de la communauté</label>
                    <input value={name} onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                      style={{ background: 'var(--sat-void)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: 'var(--sat-muted)' }}>Description</label>
                    <textarea value={description} onChange={(e) => setDescription(e.target.value)}
                      rows={3} placeholder="Décris ta communauté..."
                      className="w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none resize-none"
                      style={{ background: 'var(--sat-void)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }} />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-medium" style={{ background: 'var(--sat-hover)', color: 'var(--sat-muted)' }}>Annuler</button>
                    <button onClick={handleSave} disabled={saving || !name.trim()}
                      className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition disabled:opacity-40"
                      style={{ background: 'var(--sat-accent)' }}>
                      {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-4 text-center">
                  <p className="text-sm" style={{ color: 'var(--sat-muted)' }}>Seuls les administrateurs peuvent modifier la communauté.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'danger' && (
            <div className="space-y-3">
              {myRole !== 'OWNER' && (
                <button onClick={onLeave}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition text-left hover:opacity-90"
                  style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)' }}>
                  <div>
                    <p className="text-sm font-bold" style={{ color: '#EF4444' }}>Quitter la communauté</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--sat-faint)' }}>Tu pourras la rejoindre à nouveau via une invitation.</p>
                  </div>
                </button>
              )}
              {myRole === 'OWNER' && (
                <button onClick={onDelete}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition text-left hover:opacity-90"
                  style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)' }}>
                  <div>
                    <p className="text-sm font-bold" style={{ color: '#EF4444' }}>Supprimer la communauté</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--sat-faint)' }}>Action irréversible. Tous les salons et messages seront perdus.</p>
                  </div>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Modale ajout salon ──
function AddChannelModal({ categoryId, onClose, onCreate }: {
  categoryId: string | null; onClose: () => void; onCreate: (name: string, type: 'TEXT' | 'VOICE', categoryId: string | null) => void;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState<'TEXT' | 'VOICE'>('TEXT');
  return (
    <div className="modal modal-open fixed inset-0 z-[9990] flex items-center justify-center p-4" style={{ background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div className="modal-box w-full max-w-sm rounded-2xl p-5" style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }} onClick={(e) => e.stopPropagation()}>
        <h2 className="text-base font-bold mb-4" style={{ color: 'var(--sat-text)' }}>Créer un salon</h2>
        <div className="flex gap-2 mb-4">
          {(['TEXT', 'VOICE'] as const).map((t) => (
            <button key={t} onClick={() => setType(t)}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold transition flex items-center justify-center gap-2"
              style={{ background: type === t ? 'var(--sat-accent-glow)' : 'var(--sat-hover)', border: `1.5px solid ${type === t ? 'var(--sat-accent)' : 'transparent'}`, color: type === t ? 'var(--sat-accent)' : 'var(--sat-muted)' }}>
              {t === 'TEXT' ? <><Hash size={15} /> Textuel</> : <><SpeakerIcon size={15} /> Vocal</>}
            </button>
          ))}
        </div>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') onCreate(name, type, categoryId); }}
          placeholder="nom-du-salon"
          className="w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none mb-4"
          style={{ background: 'var(--sat-void)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }} />
        <div className="flex gap-2">
          <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-medium" style={{ background: 'var(--sat-hover)', color: 'var(--sat-muted)' }}>Annuler</button>
          <button onClick={() => onCreate(name, type, categoryId)} disabled={!name.trim()}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition disabled:opacity-40" style={{ background: 'var(--sat-accent)' }}>
            Créer le salon
          </button>
        </div>
      </div>
    </div>
  );
}
