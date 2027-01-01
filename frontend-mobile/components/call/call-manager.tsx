import { useEffect } from 'react';
import { Alert } from 'react-native';
import { connectSocket } from '@/lib/socket';
import { callsAvailable, callsUnavailableReason } from '@/lib/webrtc';
import { useCallStore, type CallType } from '@/store/call';
import { useSessionStore } from '@/store/session';
import { CallScreen } from './call-screen';
import { GroupCallScreen } from './group-call-screen';

interface IncomingPayload {
  offer: { type: string; sdp: string };
  callType?: CallType;
  callerName?: string;
  callerImage?: string | null;
  conversationId: string;
}

/**
 * Appels pour toute l'app : écoute les appels entrants quel que soit l'écran
 * (le serveur sonne dans la salle personnelle `user:<id>`) et affiche l'écran
 * d'appel. Monté une fois, une fois la session ouverte.
 */
export function CallManager({ userId }: { userId: string }) {
  const activeCall = useCallStore((s) => s.activeCall);
  const endCall = useCallStore((s) => s.endCall);
  const groupCall = useCallStore((s) => s.groupCall);
  const endGroupCall = useCallStore((s) => s.endGroupCall);
  const profile = useSessionStore((s) => s.profile);

  useEffect(() => {
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    const onIncoming = (p: IncomingPayload) => {
      if (!p?.conversationId || !p.offer) return;
      if (!callsAvailable()) {
        // Expo Go : on ne refuse pas, pour laisser sonner le site s'il est ouvert
        Alert.alert(`Appel de ${p.callerName || 'quelqu’un'}`, callsUnavailableReason());
        return;
      }
      const accepted = useCallStore.getState().receiveCall({
        conversationId: p.conversationId,
        callType: p.callType === 'video' ? 'video' : 'audio',
        peerName: p.callerName,
        peerImage: p.callerImage ?? null,
        incomingOffer: p.offer,
      });
      // Déjà en appel : occupé
      if (!accepted) void connectSocket().then((s) => s?.emit('call_reject', { conversationId: p.conversationId }));
    };
    // Appels de groupe : sonnerie, et état « appel en cours » (bouton Rejoindre)
    const onGroupIncoming = (p: {
      conversationId: string;
      callType?: CallType;
      callerName?: string;
      groupName?: string;
      groupImage?: string | null;
    }) => {
      if (!p?.conversationId) return;
      if (!callsAvailable()) {
        Alert.alert(`Appel de groupe · ${p.groupName || 'Groupe'}`, callsUnavailableReason());
        return;
      }
      // Déjà en appel : on laisse passer, le bouton Rejoindre reste disponible
      useCallStore.getState().receiveGroupCall({
        conversationId: p.conversationId,
        callType: p.callType === 'video' ? 'video' : 'audio',
        groupName: p.groupName || 'Groupe',
        groupImage: p.groupImage ?? null,
        callerName: p.callerName,
      });
    };
    const onGroupState = (p: {
      conversationId: string;
      active: boolean;
      callType: CallType | null;
      participantIds: string[];
    }) => {
      if (!p?.conversationId) return;
      useCallStore
        .getState()
        .setOngoing(p.conversationId, p.active ? { callType: p.callType || 'audio', participantIds: p.participantIds || [] } : null);
    };
    // Même connexion Socket.IO que le reste de l'app (créée une seule fois)
    void connectSocket().then((socket) => {
      if (!socket || cancelled) return;
      socket.on('call_incoming', onIncoming);
      socket.on('group_call_incoming', onGroupIncoming);
      socket.on('group_call_state', onGroupState);
      cleanup = () => {
        socket.off('call_incoming', onIncoming);
        socket.off('group_call_incoming', onGroupIncoming);
        socket.off('group_call_state', onGroupState);
      };
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [userId]);

  if (groupCall) {
    return (
      <GroupCallScreen
        key={`${groupCall.conversationId}-${groupCall.isIncoming}`}
        call={groupCall}
        myId={userId}
        myName={profile?.nickname || profile?.name}
        myImage={profile?.image ?? null}
        onClose={endGroupCall}
      />
    );
  }
  if (!activeCall) return null;
  // `key` : un nouvel appel repart d'un écran neuf
  return <CallScreen key={`${activeCall.conversationId}-${activeCall.isIncoming}`} call={activeCall} onClose={endCall} />;
}
