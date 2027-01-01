import { create } from 'zustand';

export type CallType = 'audio' | 'video';

export interface ActiveCall {
  conversationId: string;
  callType: CallType;
  isIncoming: boolean;
  peerName?: string;
  peerImage?: string | null;
  /** Offre SDP reçue (appel entrant uniquement) */
  incomingOffer?: { type: string; sdp: string };
}

/** Appel de groupe (maillage WebRTC, comme sur le site). */
export interface GroupCall {
  conversationId: string;
  callType: CallType;
  isIncoming: boolean;
  groupName: string;
  groupImage?: string | null;
  /** Qui a lancé l'appel (appel entrant) */
  callerName?: string;
}

/** Appel de groupe en cours dans une conversation (bouton « Rejoindre »). */
export interface OngoingGroupCall {
  callType: CallType;
  participantIds: string[];
}

interface CallState {
  activeCall: ActiveCall | null;
  groupCall: GroupCall | null;
  ongoing: Record<string, OngoingGroupCall>;
  /** Lance un appel sortant. Renvoie false si un appel est déjà en cours. */
  startCall: (call: Omit<ActiveCall, 'isIncoming' | 'incomingOffer'>) => boolean;
  /** Appel entrant. Renvoie false si on est déjà en appel (occupé). */
  receiveCall: (call: Omit<ActiveCall, 'isIncoming'>) => boolean;
  endCall: () => void;
  /** Lance (ou rejoint) l'appel d'un groupe. False si un appel est déjà en cours. */
  startGroupCall: (call: Omit<GroupCall, 'isIncoming'>) => boolean;
  /** Sonnerie d'un appel de groupe. False si déjà en appel. */
  receiveGroupCall: (call: Omit<GroupCall, 'isIncoming'>) => boolean;
  endGroupCall: () => void;
  setOngoing: (conversationId: string, call: OngoingGroupCall | null) => void;
}

export const useCallStore = create<CallState>((set, get) => ({
  activeCall: null,
  groupCall: null,
  ongoing: {},
  startCall: (call) => {
    if (get().activeCall || get().groupCall) return false;
    set({ activeCall: { ...call, isIncoming: false } });
    return true;
  },
  receiveCall: (call) => {
    if (get().activeCall || get().groupCall) return false;
    set({ activeCall: { ...call, isIncoming: true } });
    return true;
  },
  endCall: () => set({ activeCall: null }),
  startGroupCall: (call) => {
    if (get().activeCall || get().groupCall) return false;
    set({ groupCall: { ...call, isIncoming: false } });
    return true;
  },
  receiveGroupCall: (call) => {
    if (get().activeCall || get().groupCall) return false;
    set({ groupCall: { ...call, isIncoming: true } });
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
