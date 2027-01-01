'use client';

import type { ChatUser, Conversation } from '@/store/chatStore';
import { formatLastSeen } from '@/store/presenceStore';
import { useCallStore } from '@/store/callStore';
import { mediaUrl } from '@/lib/media';
import { Avatar } from '@/components/Avatar';
import { PhoneIcon, SearchIcon, StarIcon, TimerIcon, VideoIcon } from '@/components/Icons';
import { disappearingShort } from './DisappearingSetting';
import { useEffect } from 'react';
import { useChatSocket } from '@/hooks/useChatSocket';
import { authClient } from '@/lib/auth-client';

interface Props {
  currentConv: Conversation;
  getOtherUser: (conv: Conversation) => ChatUser | null;
  getTitle: (conv: Conversation) => string;
  isOnline: (userId: string) => boolean;
  lastSeenById: Record<string, string | null | undefined>;
  openGroupPanel: () => void;
  onToggleContact: () => void;
  onSearch: () => void;
  onShowStarred?: () => void;
}

// En-tête de la conversation ouverte : avatar, statut, appels
export function ChatHeader({
  currentConv, getOtherUser, getTitle, isOnline, lastSeenById,
  openGroupPanel, onToggleContact, onSearch, onShowStarred,
}: Props) {
  const startCall = useCallStore((s) => s.startCall);
  const startGroupCall = useCallStore((s) => s.startGroupCall);
  const ongoing = useCallStore((s) => s.ongoing[currentConv.id]);
  const inGroupCall = useCallStore((s) => s.groupCall?.conversationId === currentConv.id);
  const myId = authClient.useSession().data?.user?.id;
  const socket = useChatSocket();
  const isGroup = currentConv.type === 'GROUP';

  // Appel de groupe déjà en cours dans ce groupe ? (pour proposer de le rejoindre)
  useEffect(() => {
    if (!socket || !isGroup) return;
    const id = currentConv.id;
    socket.emit('group_call_status', { conversationId: id }, (st: { active: boolean; callType: 'audio' | 'video' | null; participantIds: string[] } | null) => {
      if (!st) return;
      useCallStore.getState().setOngoing(id, st.active ? { callType: st.callType || 'audio', participantIds: st.participantIds } : null);
    });
  }, [socket, isGroup, currentConv.id]);
          const otherUser = getOtherUser(currentConv);
      const online = otherUser ? isOnline(otherUser.id) : false;
      return (
        <>
          <button
            onClick={currentConv.type === 'GROUP' ? openGroupPanel : onToggleContact}
            className="relative flex-shrink-0 cursor-pointer"
            title={currentConv.type === 'GROUP' ? 'Infos du groupe' : 'Infos du contact'}
          >
            {currentConv.type === 'GROUP'
              ? <div className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold overflow-hidden"
                  style={{ background: 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))' }}>
                  {currentConv.image ? <img src={mediaUrl(currentConv.image)} className="w-full h-full object-cover" alt="" /> : getTitle(currentConv).charAt(0).toUpperCase()}
                </div>
              : <Avatar user={otherUser || {}} size="xs" className="w-7 h-7" />}
            {currentConv.type === 'DM' && (
              <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full"
                style={{ background: online ? 'var(--sat-online)' : 'var(--sat-offline)', border: '1.5px solid var(--sat-main)' }} />
            )}
          </button>

          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <button onClick={currentConv.type === 'GROUP' ? openGroupPanel : onToggleContact}
              className="text-[15px] font-bold truncate hover:opacity-80 transition"
              title={currentConv.type === 'DM' ? 'Infos du contact' : 'Infos du groupe'}>
              {getTitle(currentConv)}
            </button>
            {disappearingShort(currentConv.disappearingSeconds) && (
              <span title="Messages éphémères activés" className="flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0"
                style={{ background: 'var(--sat-hover)', color: 'var(--sat-muted)' }}>
                <TimerIcon size={11} /> {disappearingShort(currentConv.disappearingSeconds)}
              </span>
            )}
            <span className="text-xs truncate min-w-0" style={{ color: online ? 'var(--sat-online)' : 'var(--sat-faint)' }}>
              {currentConv.type === 'GROUP'
                ? `— ${currentConv.participants.length} membres`
                : online
                  ? '— En ligne'
                  : `— ${formatLastSeen(lastSeenById[otherUser?.id ?? ''] ?? otherUser?.lastSeenAt) ?? 'Hors ligne'}`}
            </span>
          </div>

          {/* Actions header */}
          <div className="flex items-center gap-0.5">
            <button onClick={onSearch} title="Rechercher dans la discussion" aria-label="Rechercher dans la discussion"
              className="w-8 h-8 rounded flex items-center justify-center transition"
              style={{ color: 'var(--sat-muted)' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--sat-text)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--sat-muted)')}>
              <SearchIcon size={16} />
            </button>
            {onShowStarred && (
              <button onClick={onShowStarred} title="Messages importants" aria-label="Messages importants"
                className="w-8 h-8 rounded flex items-center justify-center transition"
                style={{ color: 'var(--sat-muted)' }}
                onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--sat-text)')}
                onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--sat-muted)')}>
                <StarIcon size={16} />
              </button>
            )}
            {(() => {
              const title = getTitle(currentConv);
              const launch = (callType: 'audio' | 'video') => {
                if (isGroup) {
                  startGroupCall({ conversationId: currentConv.id, callType, groupName: title, groupImage: currentConv.image ?? null });
                } else {
                  startCall({ conversationId: currentConv.id, callType, peerName: title, peerImage: otherUser?.image ?? undefined });
                }
              };
              const canJoin = isGroup && !!ongoing && !inGroupCall && !(myId && ongoing.participantIds.includes(myId));
              return (
                <>
                  {canJoin && (
                    <button onClick={() => launch(ongoing.callType)} title="Rejoindre l'appel en cours"
                      className="h-7 px-3 mr-1 rounded-full flex items-center gap-1.5 text-xs font-semibold text-white transition hover:brightness-110"
                      style={{ background: '#22A06B' }}>
                      {ongoing.callType === 'video' ? <VideoIcon size={14} /> : <PhoneIcon size={14} />}
                      Rejoindre
                      <span className="opacity-80">· {ongoing.participantIds.length}</span>
                    </button>
                  )}
                  <button onClick={() => launch('audio')} title={isGroup ? 'Appel vocal de groupe' : 'Appel audio'}
                    aria-label={isGroup ? 'Appel vocal de groupe' : 'Appel audio'}
                    className="w-8 h-8 rounded flex items-center justify-center transition"
                    style={{ color: 'var(--sat-muted)' }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--sat-text)')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--sat-muted)')}>
                    <PhoneIcon size={16} />
                  </button>
                  <button onClick={() => launch('video')} title={isGroup ? 'Appel vidéo de groupe' : 'Appel vidéo'}
                    aria-label={isGroup ? 'Appel vidéo de groupe' : 'Appel vidéo'}
                    className="w-8 h-8 rounded flex items-center justify-center transition"
                    style={{ color: 'var(--sat-muted)' }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--sat-text)')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--sat-muted)')}>
                    <VideoIcon size={16} />
                  </button>
                </>
              );
            })()}
          </div>
        </>
      );
}
