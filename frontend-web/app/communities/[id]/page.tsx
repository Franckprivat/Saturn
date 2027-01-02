'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { mediaUrl } from '@/lib/media';
import { getSession } from '@/lib/auth-client';
import { useChatSocket } from '@/hooks/useChatSocket';
import { useVoiceChannel } from '@/hooks/useVoiceChannel';
import {
  useCommunityStore, canAdmin, can, ROLE_LABELS, ROLE_COLORS,
  type CommunityDetail, type Channel, type CommunityRole,
  type CommunityMemberEntry,
} from '@/store/communityStore';
import { Avatar } from '@/components/ui/Avatar';
import { PageLoader } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/Toast';
import { ChannelChat } from '@/components/communities/ChannelChat';
import { CreateCommunityModal } from '@/components/communities/CreateCommunityModal';
import { InvitePeopleModal } from '@/components/communities/InvitePeopleModal';
import { CommunityOverview, RoleIcon, type SettingsSection } from '@/components/communities/CommunityOverview';
import { CommunitySettings } from '@/components/communities/CommunitySettings';
import { MemberCard } from '@/components/communities/MemberCard';
import { ChannelDialog, type ChannelDraft } from '@/components/communities/ChannelDialog';
import { ReportDialog, type ReportTargetRef } from '@/components/moderation/ReportDialog';
import { MicIcon, MicOffIcon, PhoneOffIcon, SpeakerIcon } from '@/components/ui/Icons';
import type { ChatUser } from '@/store/chatStore';
import { apiErrorMessage } from '@/lib/errors';
import { MobileBackButton } from '@/components/layout/MobileBackButton';
import { cx } from '@/components/chat/utils';
import { useHideMobileNav } from '@/store/mobileNavStore';
import { IconSwap } from '@/components/ui/IconSwap';
import { SidePanelFrame } from '@/components/layout/SidePanelFrame';
import {
  BellOff, BookOpen, ChevronDown, Flag, FolderPlus, Hash, HeadphoneOff, Headphones, LogOut, Megaphone, Plus,
  Settings, UserPlus, Users,
} from 'lucide-react';
import { ConfirmDialog, PromptDialog } from '@/components/communities/CommunityUI';

type ConfirmState = { title: string; text?: string; label: string; danger?: boolean; run: () => Promise<void> | void };
type PromptState = { title: string; label?: string; placeholder?: string; confirmLabel: string; required?: boolean; run: (v: string) => Promise<void> | void };

type MemberUser = CommunityMemberEntry['user'];

function dn(u: { nickname?: string | null; email?: string | null } | null | undefined) {
  if (!u) return 'Inconnu';
  return u.nickname?.trim() || u.email?.split('@')[0] || 'Inconnu';
}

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
  // Réglages en pleine page (section ouverte), fiche membre, salon à créer / modifier, signalement
  const searchParams = useSearchParams();
  const [settingsSection, setSettingsSection] = useState<SettingsSection | null>(
    () => (searchParams?.get('settings') as SettingsSection | null) ?? null,
  );
  const [memberCard, setMemberCard] = useState<string | null>(null);
  const [channelDialog, setChannelDialog] = useState<null | { categoryId: string | null; channel?: Channel }>(null);
  const [reportTarget, setReportTarget] = useState<null | { target: ReportTargetRef; followUp?: { label: string; run: () => Promise<void> } }>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [friends, setFriends] = useState<ChatUser[]>([]);
  // Fenêtres de confirmation et de saisie (à la place de window.confirm / window.prompt)
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [promptState, setPromptState] = useState<PromptState | null>(null);

  const voice = useVoiceChannel(socket);

  // ── Chargement ──
  useEffect(() => {
    getSession().then(({ data }) => { if (data?.user) setCurrentUser(data.user); }).catch(() => {});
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
      await loadDetail();
      // On arrive sur la vue d'ensemble de la communauté
      setCurrentChannel(null);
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

  const submitChannel = async (draft: ChannelDraft, channel?: Channel) => {
    try {
      const res = channel
        ? await api.patch(`/communities/${communityId}/channels/${channel.id}`, {
            name: draft.name, topic: draft.topic || null, announcement: draft.announcement, categoryId: draft.categoryId,
          })
        : await api.post(`/communities/${communityId}/channels`, {
            name: draft.name, type: draft.type, categoryId: draft.categoryId ?? undefined,
            announcement: draft.announcement, topic: draft.topic || undefined,
          });
      setDetail(res.data);
      if (channel && currentChannel?.id === channel.id) {
        const updated = [...(res.data as CommunityDetail).categories.flatMap((c) => c.channels), ...(res.data as CommunityDetail).channels].find((c) => c.id === channel.id);
        if (updated) setCurrentChannel(updated);
      }
      setChannelDialog(null);
    } catch (err) {
      toast(apiErrorMessage(err, channel ? 'Modification du salon impossible' : 'Création du salon impossible'), 'error');
    }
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
    try {
      const r = await api.patch(`/communities/${communityId}/members/${userId}/role`, { role });
      setDetail(r.data);
      toast(`${dn(userById[userId])} est maintenant ${ROLE_LABELS[role].toLowerCase()}`, 'success');
    } catch (err) { toast(apiErrorMessage(err, 'Action refusée'), 'error'); }
  };
  const muteMember = async (userId: string, minutes: number) => {
    try {
      const r = await api.post(`/communities/${communityId}/members/${userId}/mute`, { minutes });
      setDetail(r.data);
      toast(minutes ? `${dn(userById[userId])} ne peut plus écrire pour le moment` : 'Sourdine levée', 'success');
    } catch (err) { toast(apiErrorMessage(err, 'Action refusée'), 'error'); }
  };
  const kickMember = (userId: string) => {
    setMemberCard(null);
    setConfirmState({
      title: `Exclure ${dn(userById[userId])} ?`,
      text: 'Ce membre quitte la communauté. Il pourra revenir avec une nouvelle invitation.',
      label: 'Exclure',
      danger: true,
      run: async () => {
        await api.delete(`/communities/${communityId}/members/${userId}`).then(loadDetail)
          .catch((err) => toast(apiErrorMessage(err, 'Action refusée'), 'error'));
        setConfirmState(null);
      },
    });
  };

  const banMember = (userId: string) => {
    setMemberCard(null);
    setPromptState({
      title: `Bannir ${dn(userById[userId])} ?`,
      label: 'Raison (facultative)',
      placeholder: 'Visible par l’équipe dans le journal',
      confirmLabel: 'Bannir',
      required: false,
      run: async (reason) => {
        await api.post(`/communities/${communityId}/bans`, { userId, reason: reason || undefined })
          .then(loadDetail).catch((err) => toast(apiErrorMessage(err, 'Action refusée'), 'error'));
        setPromptState(null);
      },
    });
  };

  const transferOwnership = (userId: string) => {
    setMemberCard(null);
    setConfirmState({
      title: `Confier la communauté à ${dn(userById[userId])} ?`,
      text: 'Cette personne devient propriétaire et tu deviens admin. Seule elle pourra te rendre la propriété.',
      label: 'Transférer',
      danger: true,
      run: async () => {
        await api.post(`/communities/${communityId}/transfer`, { userId }).then((r) => setDetail(r.data))
          .catch((err) => toast(apiErrorMessage(err, 'Transfert impossible'), 'error'));
        setConfirmState(null);
      },
    });
  };

  const reportMember = (userId: string) => {
    setMemberCard(null);
    setReportTarget({ target: { type: 'USER', label: dn(userById[userId]), userId, communityId } });
  };
  const reportCommunity = () => setReportTarget({
    target: { type: 'COMMUNITY', label: 'cette communauté', communityId },
    followUp: myRole !== 'OWNER' ? { label: 'Quitter la communauté', run: doLeave } : undefined,
  });

  /** Ouvre (ou crée) la conversation privée avec un membre. */
  const messageMember = async (userId: string) => {
    setMemberCard(null);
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
  const isStaff = myRole !== 'MEMBER';
  const todoCount = (detail.pendingRequests ?? 0) + (detail.openReports ?? 0);
  const me = detail.members.find((m) => m.user.id === currentUser?.id);
  const amMuted = !!me?.mutedUntil && new Date(me.mutedUntil) > new Date();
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
              className="relative w-11 h-11 rounded-2xl flex items-center justify-center text-sm font-bold overflow-hidden transition text-white flex-shrink-0"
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
                <MenuItem icon={BookOpen} label="Vue d’ensemble" onClick={() => { setSettingsOpen(false); setCurrentChannel(null); setMobileShowMain(true); }} />
                {can(detail, 'invite') && <MenuItem icon={UserPlus} label="Inviter des gens" accent onClick={openInvite} />}
                {isStaff && (
                  <MenuItem icon={Settings} label="Réglages de la communauté" onClick={() => { setSettingsOpen(false); setSettingsSection(canAdmin(myRole) ? 'general' : 'members'); }} />
                )}
                {can(detail, 'manageChannels') && (
                  <>
                    <div className="h-px my-1.5 mx-3" style={{ background: 'var(--sat-border)' }} />
                    <MenuItem icon={Plus} label="Créer un salon" onClick={() => { setSettingsOpen(false); setChannelDialog({ categoryId: null }); }} />
                    <MenuItem icon={FolderPlus} label="Créer une catégorie" onClick={() => { setSettingsOpen(false); addCategory(); }} />
                  </>
                )}
                <div className="h-px my-1.5 mx-3" style={{ background: 'var(--sat-border)' }} />
                <MenuItem icon={Flag} label="Signaler la communauté" onClick={() => { setSettingsOpen(false); reportCommunity(); }} />
                {myRole !== 'OWNER' && (
                  <MenuItem icon={LogOut} label="Quitter la communauté" danger onClick={() => { setSettingsOpen(false); leaveCommunity(); }} />
                )}
              </div>
            </>
          )}
        </div>

        {/* Liste salons */}
        <div className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
          <button onClick={() => { setCurrentChannel(null); setMobileShowMain(true); }}
            className="sat-c-press w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm font-semibold transition"
            style={{ background: !currentChannel ? 'var(--sat-active)' : 'transparent', color: !currentChannel ? 'var(--sat-text)' : 'var(--sat-muted)' }}
            onMouseEnter={(e) => { if (currentChannel) e.currentTarget.style.background = 'var(--sat-hover)'; }}
            onMouseLeave={(e) => { if (currentChannel) e.currentTarget.style.background = 'transparent'; }}>
            <BookOpen size={17} />
            <span className="flex-1 text-left">Vue d’ensemble</span>
            {isStaff && todoCount > 0 && (
              <span className="min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center text-white" style={{ background: '#B3261E' }}>{todoCount}</span>
            )}
          </button>
          {detail.categories.map((cat) => (
            <div key={cat.id}>
              <div className="flex items-center justify-between px-2 mb-1 group">
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--sat-muted)' }}>{cat.name}</span>
                {can(detail, 'manageChannels') && (
                  <button onClick={() => setChannelDialog({ categoryId: cat.id })} title="Ajouter un salon"
                    className="md:opacity-0 md:group-hover:opacity-100 transition" style={{ color: 'var(--sat-muted)' }}><Plus size={15} /></button>
                )}
              </div>
              {cat.channels.map((ch) => (
                <ChannelRow key={ch.id} ch={ch} active={currentChannel?.id === ch.id}
                  voiceUsers={voiceUsers[ch.id] ?? []} userById={userById}
                  canManage={can(detail, 'manageChannels')} onSelect={() => selectChannel(ch)} onEdit={() => setChannelDialog({ categoryId: ch.categoryId, channel: ch })} />
              ))}
            </div>
          ))}

          {orphanChannels.length > 0 && (
            <div>
              {orphanChannels.map((ch) => (
                <ChannelRow key={ch.id} ch={ch} active={currentChannel?.id === ch.id}
                  voiceUsers={voiceUsers[ch.id] ?? []} userById={userById}
                  canManage={can(detail, 'manageChannels')} onSelect={() => selectChannel(ch)} onEdit={() => setChannelDialog({ categoryId: ch.categoryId, channel: ch })} />
              ))}
            </div>
          )}

          {can(detail, 'manageChannels') && (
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
              style={{ background: voice.selfMuted ? 'rgba(239,68,68,0.12)' : 'var(--sat-hover)', color: voice.selfMuted ? '#B3261E' : 'var(--sat-text)' }}>
              <IconSwap active={voice.selfMuted} on={<MicOffIcon size={16} />} off={<MicIcon size={16} />} />
            </button>
            <button onClick={voice.toggleDeafen} title={voice.deafened ? 'Réactiver le son' : 'Se rendre sourd'}
              className="w-8 h-8 rounded-lg flex items-center justify-center transition"
              style={{ background: voice.deafened ? 'rgba(239,68,68,0.12)' : 'var(--sat-hover)', color: voice.deafened ? '#B3261E' : 'var(--sat-text)' }}>
              <IconSwap active={voice.deafened} on={<HeadphoneOff size={16} />} off={<Headphones size={16} />} />
            </button>
            <button onClick={voice.leave} title="Se déconnecter"
              className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(239,68,68,0.12)', color: '#B3261E' }}>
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
        <ChannelChat key={currentChannel.id} conversationId={currentChannel.conversationId} channelName={currentChannel.name} socket={socket} currentUser={currentUser}
          onBack={() => setMobileShowMain(false)}
          topic={currentChannel.topic} announcement={currentChannel.announcement}
          readOnlyReason={amMuted ? 'muted' : currentChannel.announcement && myRole === 'MEMBER' ? 'announcement' : null}
          mutedUntil={me?.mutedUntil} canModerate={isStaff} communityId={communityId}
          onOpenMember={(id) => setMemberCard(id)} />
      ) : (
        <CommunityOverview detail={detail} currentUserId={currentUser?.id}
          onBack={() => setMobileShowMain(false)}
          onInvite={openInvite}
          onOpenSettings={(section) => setSettingsSection(section ?? 'members')}
          onOpenChannel={selectChannel}
          onOpenMember={(id) => setMemberCard(id)}
          onReport={reportCommunity}
          onLeave={leaveCommunity} />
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
            {can(detail, 'invite') && (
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
                  const muted = !!mem.mutedUntil && new Date(mem.mutedUntil) > new Date();
                  return (
                    <button key={mem.id} onClick={() => setMemberCard(mem.user.id)}
                      className="sat-c-press w-full flex items-center gap-3 px-2 py-2 rounded-xl transition text-left hover:bg-[var(--sat-hover)]"
                      style={{ background: memberCard === mem.user.id ? 'var(--sat-hover)' : undefined }}>
                      <Avatar user={mem.user} size="xs" className="w-8 h-8" />
                      <span className="flex-1 min-w-0 text-sm font-medium truncate" style={{ color: 'var(--sat-text)' }}>
                        {dn(mem.user)}{isMe && <span style={{ color: 'var(--sat-faint)' }}> (toi)</span>}
                      </span>
                      {muted && <BellOff size={13} style={{ color: 'var(--sat-accent)' }} aria-label="En sourdine" />}
                      <RoleIcon role={mem.role} />
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        </SidePanelFrame>
      )}

      {channelDialog && (
        <ChannelDialog channel={channelDialog.channel} categoryId={channelDialog.categoryId} categories={detail.categories}
          onClose={() => setChannelDialog(null)}
          onSubmit={(draft) => submitChannel(draft, channelDialog.channel)}
          onDelete={channelDialog.channel ? () => { const ch = channelDialog.channel!; setChannelDialog(null); deleteChannel(ch); } : undefined} />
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
      {settingsSection && (
        <CommunitySettings
          detail={detail}
          initialSection={settingsSection}
          currentUserId={currentUser?.id}
          onClose={() => { setSettingsSection(null); if (searchParams?.get('settings')) router.replace(`/communities/${communityId}`); }}
          onChanged={loadDetail}
          onOpenMember={(id) => setMemberCard(id)}
          onLeave={leaveCommunity}
          onDelete={deleteCommunity}
        />
      )}
      {memberCard && (
        <MemberCard detail={detail} userId={memberCard} currentUserId={currentUser?.id}
          onClose={() => setMemberCard(null)}
          onMessage={messageMember}
          onSetRole={setMemberRole}
          onMute={muteMember}
          onKick={kickMember}
          onBan={banMember}
          onReport={reportMember}
          onTransfer={transferOwnership} />
      )}
      {reportTarget && (
        <ReportDialog target={reportTarget.target} followUp={reportTarget.followUp} onClose={() => setReportTarget(null)} />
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
      style={{ color: danger ? '#B3261E' : accent ? 'var(--sat-accent)' : 'var(--sat-text)' }}>
      <Icon size={17} strokeWidth={2} />
      {label}
    </button>
  );
}

// ── Ligne de salon ──
function ChannelRow({ ch, active, voiceUsers, userById, canManage, onSelect, onEdit }: {
  ch: Channel; active: boolean; voiceUsers: string[]; userById: Record<string, MemberUser>;
  canManage: boolean; onSelect: () => void; onEdit: () => void;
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
            : ch.announcement ? <Megaphone size={16} /> : <Hash size={16} />}
        </span>
        <span className="flex-1 text-sm font-medium truncate">{ch.name}</span>
        {canManage && (
          <button aria-label="Modifier le salon" title="Modifier le salon" onClick={(e) => { e.stopPropagation(); onEdit(); }} className="md:opacity-0 md:group-hover:opacity-100 transition hover:text-[var(--sat-text)]" style={{ color: 'var(--sat-faint)' }}><Settings size={14} /></button>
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
                    <div className="relative w-24 h-24 rounded-2xl flex items-center justify-center transition duration-150"
                      style={{
                        background: 'var(--sat-surface)',
                        border: `3px solid ${t.speaking ? 'var(--sat-online)' : 'transparent'}`,
                        boxShadow: t.speaking ? '0 0 0 3px rgba(34,197,94,0.25)' : 'none',
                      }}>
                      <Avatar user={u || { id: t.userId }} size="lg" className="w-16 h-16" />
                      {t.muted && <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full flex items-center justify-center text-white" style={{ background: '#B3261E' }}><MicOffIcon size={13} /></span>}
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
                style={{ background: voice.selfMuted ? '#B3261E' : 'var(--sat-surface)', color: voice.selfMuted ? '#fff' : 'var(--sat-text)' }}>
                <IconSwap active={voice.selfMuted} on={<MicOffIcon size={22} />} off={<MicIcon size={22} />} />
              </button>
              <button aria-label="Quitter le salon vocal" onClick={voice.leave} className="w-14 h-14 rounded-full flex items-center justify-center text-white" style={{ background: '#B3261E' }}><PhoneOffIcon size={24} /></button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
