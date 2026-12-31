import { create } from 'zustand';
import { api } from '@/lib/api';
import { loadCallLog, type CallEntry } from '@/lib/callLog';

type Brief = { id: string; nickname?: string | null; image?: string | null; avatarColor?: string | null };

export type FriendRequestItem = {
  id: string;
  status: string;
  createdAt: string;
  requester: Brief;
  addressee: Brief;
};

export type CommunityInviteItem = {
  id: string;
  createdAt: string;
  message?: string | null;
  inviter: Brief;
  community: { id: string; name: string; image?: string | null; _count?: { members: number } };
};

export type JoinRequestItem = {
  id: string;
  createdAt: string;
  message?: string | null;
  user: Brief;
  community: { id: string; name: string; image?: string | null };
};

/** Appels manqués affichés dans la cloche : ceux des 7 derniers jours. */
const MISSED_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Centre d'activité (la cloche) : tout ce qui attend une réponse, lu depuis le
 * serveur pour être identique sur chaque appareil.
 */
interface ActivityState {
  loaded: boolean;
  friendRequests: FriendRequestItem[];
  invites: CommunityInviteItem[];
  joinRequests: JoinRequestItem[];
  missedCalls: CallEntry[];
  refresh: (myId?: string) => Promise<void>;
  /** Retire une ligne traitée sans attendre le rechargement. */
  drop: (kind: 'friend' | 'invite' | 'join' | 'call', id: string) => void;
  pendingCount: () => number;
}

let lastMyId: string | null = null;

export const useActivityStore = create<ActivityState>((set, get) => ({
  loaded: false,
  friendRequests: [],
  invites: [],
  joinRequests: [],
  missedCalls: [],

  refresh: async (myId) => {
    if (myId) lastMyId = myId;
    const me = lastMyId;
    const [friends, invites, joins, calls] = await Promise.all([
      api.get<FriendRequestItem[]>('/friends/requests').then((r) => r.data).catch(() => null),
      api.get<CommunityInviteItem[]>('/community-invitations/me').then((r) => r.data).catch(() => null),
      api.get<JoinRequestItem[]>('/community-invitations/join-requests').then((r) => r.data).catch(() => null),
      loadCallLog().catch(() => null),
    ]);
    const since = Date.now() - MISSED_WINDOW_MS;
    set((s) => ({
      loaded: true,
      friendRequests: friends
        ? friends.filter((f) => f.status === 'PENDING' && f.addressee?.id === me)
        : s.friendRequests,
      invites: invites ?? s.invites,
      joinRequests: joins ?? s.joinRequests,
      missedCalls: calls
        ? calls
          .filter((c) => c.status === 'missed' && c.direction === 'incoming'
            && new Date(c.timestamp).getTime() > since)
          .slice(0, 5)
        : s.missedCalls,
    }));
  },

  drop: (kind, id) => set((s) => ({
    friendRequests: kind === 'friend' ? s.friendRequests.filter((x) => x.id !== id) : s.friendRequests,
    invites: kind === 'invite' ? s.invites.filter((x) => x.id !== id) : s.invites,
    joinRequests: kind === 'join' ? s.joinRequests.filter((x) => x.id !== id) : s.joinRequests,
    missedCalls: kind === 'call' ? s.missedCalls.filter((x) => x.id !== id) : s.missedCalls,
  })),

  pendingCount: () => {
    const s = get();
    return s.friendRequests.length + s.invites.length + s.joinRequests.length;
  },
}));
