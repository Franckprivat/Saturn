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

interface CallState {
  activeCall: ActiveCall | null;
  /** Lance un appel sortant. Renvoie false si un appel est déjà en cours. */
  startCall: (call: Omit<ActiveCall, 'isIncoming' | 'incomingOffer'>) => boolean;
  /** Appel entrant. Renvoie false si on est déjà en appel (occupé). */
  receiveCall: (call: Omit<ActiveCall, 'isIncoming'>) => boolean;
  endCall: () => void;
}

export const useCallStore = create<CallState>((set, get) => ({
  activeCall: null,
  startCall: (call) => {
    if (get().activeCall) return false;
    set({ activeCall: { ...call, isIncoming: false } });
    return true;
  },
  receiveCall: (call) => {
    if (get().activeCall) return false;
    set({ activeCall: { ...call, isIncoming: true } });
    return true;
  },
  endCall: () => set({ activeCall: null }),
}));
