import { create } from 'zustand';

export interface ActiveCall {
  conversationId: string;
  callType: 'audio' | 'video';
  isIncoming: boolean;
  peerName?: string;
  peerImage?: string;
  incomingOffer?: RTCSessionDescriptionInit;
}

/** Appel de groupe (maillage WebRTC, cf. hooks/useGroupCall). */
export interface GroupCall {
  conversationId: string;
  callType: 'audio' | 'video';
  isIncoming: boolean;
  groupName: string;
  groupImage?: string | null;
  /** Qui a lancé l'appel (appel entrant) */
  callerName?: string;
}

/** Appel de groupe en cours dans une conversation (bouton « Rejoindre »). */
export interface OngoingGroupCall {
  callType: 'audio' | 'video';
  participantIds: string[];
}

interface CallState {
  activeCall: ActiveCall | null;
  groupCall: GroupCall | null;
  ongoing: Record<string, OngoingGroupCall>;
  /** Démarre un appel sortant. Ignoré si un appel est déjà en cours. */
  startCall: (c: Omit<ActiveCall, 'isIncoming'>) => boolean;
  /** Reçoit un appel entrant. Retourne false si déjà occupé (→ l'appelant doit être notifié). */
  receiveCall: (c: Omit<ActiveCall, 'isIncoming'>) => boolean;
  endCall: () => void;
  /** Lance (ou rejoint) l'appel d'un groupe. False si un appel est déjà en cours. */
  startGroupCall: (c: Omit<GroupCall, 'isIncoming'>) => boolean;
  /** Sonnerie d'un appel de groupe. False si déjà en appel. */
  receiveGroupCall: (c: Omit<GroupCall, 'isIncoming'>) => boolean;
  endGroupCall: () => void;
  setOngoing: (conversationId: string, call: OngoingGroupCall | null) => void;
}

export const useCallStore = create<CallState>((set, get) => ({
  activeCall: null,
  groupCall: null,
  ongoing: {},
  startCall: (c) => {
    if (get().activeCall || get().groupCall) return false;
    set({ activeCall: { ...c, isIncoming: false } });
    return true;
  },
  receiveCall: (c) => {
    if (get().activeCall || get().groupCall) return false;
    set({ activeCall: { ...c, isIncoming: true } });
    return true;
  },
  endCall: () => set({ activeCall: null }),
  startGroupCall: (c) => {
    if (get().activeCall || get().groupCall) return false;
    set({ groupCall: { ...c, isIncoming: false } });
    return true;
  },
  receiveGroupCall: (c) => {
    if (get().activeCall || get().groupCall) return false;
    set({ groupCall: { ...c, isIncoming: true } });
    return true;
  },
  endGroupCall: () => set({ groupCall: null }),
  setOngoing: (conversationId, call) =>
    set((s) => {
      const ongoing = { ...s.ongoing };
      if (call) ongoing[conversationId] = call;
      else delete ongoing[conversationId];
      return { ongoing };
    }),
}));

/**
 * Rappeler depuis le journal : appel de groupe si la conversation est un
 * groupe, sinon appel classique.
 */
export async function callConversation(c: { conversationId: string; callType: 'audio' | 'video'; name: string; image?: string }) {
  const { useChatStore } = await import('@/store/chatStore');
  const conv = useChatStore.getState().conversations.find((x) => x.id === c.conversationId);
  const store = useCallStore.getState();
  if (conv?.type === 'GROUP') {
    return store.startGroupCall({
      conversationId: c.conversationId, callType: c.callType,
      groupName: conv.name || c.name, groupImage: conv.image ?? c.image ?? null,
    });
  }
  return store.startCall({ conversationId: c.conversationId, callType: c.callType, peerName: c.name, peerImage: c.image });
}
