'use client';

import { useEffect } from 'react';
import { useChatSocket } from '@/hooks/useChatSocket';
import { useCallStore } from '@/store/callStore';
import { CallModal } from '@/components/calls/CallModal';
import { GroupCallModal } from '@/components/calls/GroupCallModal';
import { authClient } from '@/lib/auth-client';

/**
 * Gère les appels globalement : un seul <CallModal> monté au niveau de l'app.
 * Écoute les appels entrants peu importe la page affichée (façon WhatsApp).
 * Le signaling passe par les salles personnelles `user:<id>` (cf. chat.gateway),
 * donc aucun besoin de rejoindre la salle de conversation.
 */
export function CallManager() {
  const socket = useChatSocket();
  const activeCall = useCallStore((s) => s.activeCall);
  const receiveCall = useCallStore((s) => s.receiveCall);
  const endCall = useCallStore((s) => s.endCall);
  const groupCall = useCallStore((s) => s.groupCall);
  const endGroupCall = useCallStore((s) => s.endGroupCall);
  const { data: session } = authClient.useSession();
  const me = session?.user as { id: string; name?: string; nickname?: string | null; image?: string | null } | undefined;

  useEffect(() => {
    if (!socket) return;
    const onIncoming = ({ offer, callType, callerName, callerImage, conversationId }: {
      offer: RTCSessionDescriptionInit;
      callType?: 'audio' | 'video';
      callerName?: string;
      callerImage?: string | null;
      conversationId: string;
    }) => {
      const accepted = receiveCall({
        conversationId,
        callType: callType || 'audio',
        peerName: callerName,
        peerImage: callerImage ?? undefined,
        incomingOffer: offer,
      });
      // Déjà en appel → on refuse automatiquement (occupé)
      if (!accepted) socket.emit('call_reject', { conversationId });
    };
    socket.on('call_incoming', onIncoming);
    return () => { socket.off('call_incoming', onIncoming); };
  }, [socket, receiveCall]);

  // Appels de groupe : sonnerie, et état « appel en cours » pour le bouton Rejoindre
  useEffect(() => {
    if (!socket) return;
    const onGroupIncoming = (p: {
      conversationId: string; callType?: 'audio' | 'video';
      callerName?: string; groupName?: string; groupImage?: string | null;
    }) => {
      if (!p?.conversationId) return;
      // Déjà en appel : on laisse simplement passer (le bouton Rejoindre reste dispo)
      useCallStore.getState().receiveGroupCall({
        conversationId: p.conversationId,
        callType: p.callType === 'video' ? 'video' : 'audio',
        groupName: p.groupName || 'Groupe',
        groupImage: p.groupImage ?? null,
        callerName: p.callerName,
      });
    };
    const onGroupState = (p: {
      conversationId: string; active: boolean; callType: 'audio' | 'video' | null; participantIds: string[];
    }) => {
      if (!p?.conversationId) return;
      useCallStore.getState().setOngoing(
        p.conversationId,
        p.active ? { callType: p.callType || 'audio', participantIds: p.participantIds || [] } : null,
      );
    };
    socket.on('group_call_incoming', onGroupIncoming);
    socket.on('group_call_state', onGroupState);
    return () => {
      socket.off('group_call_incoming', onGroupIncoming);
      socket.off('group_call_state', onGroupState);
    };
  }, [socket]);

  if (!socket) return null;
  if (groupCall) {
    return (
      <GroupCallModal
        key={`${groupCall.conversationId}-${groupCall.isIncoming}`}
        socket={socket}
        call={groupCall}
        myId={me?.id}
        myName={me?.nickname || me?.name}
        myImage={me?.image ?? null}
        onClose={endGroupCall}
      />
    );
  }
  if (!activeCall) return null;

  return (
    <CallModal
      socket={socket}
      conversationId={activeCall.conversationId}
      callType={activeCall.callType}
      isIncoming={activeCall.isIncoming}
      callerName={activeCall.peerName}
      callerImage={activeCall.peerImage}
      incomingOffer={activeCall.incomingOffer}
      onClose={endCall}
    />
  );
}
