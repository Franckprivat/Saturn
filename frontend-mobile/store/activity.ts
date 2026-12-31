import { create } from 'zustand';
import { api } from '@/lib/api';

/**
 * Centre d'activité (comme la cloche du site, frontend-web/store/activityStore.ts) :
 * tout ce qui attend une réponse, lu depuis le serveur pour être identique
 * sur chaque appareil.
 */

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

export type MissedCall = {
  id: string;
  type: 'audio' | 'video';
  direction: 'incoming' | 'outgoing';
  status: 'answered' | 'missed';
  withName: string;
  withNickname?: string | null;
  withImage?: string | null;
  conversationId?: string | null;
  createdAt: string;
};

/** Appels manqués affichés : ceux des 7 derniers jours, comme sur le site. */
const MISSED_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

type Kind = 'friend' | 'invite' | 'join' | 'call';

interface ActivityState {
  loaded: boolean;
  friendRequests: FriendRequestItem[];
  invites: CommunityInviteItem[];
  joinRequests: JoinRequestItem[];
  missedCalls: MissedCall[];
  refresh: (myId: string | undefined) => Promise<void>;
  /** Retire une ligne traitée sans attendre le rechargement. */
  drop: (kind: Kind, id: string) => void;
}

export const useActivityStore = create<ActivityState>((set) => ({
  loaded: false,
  friendRequests: [],
  invites: [],
  joinRequests: [],
  missedCalls: [],

  refresh: async (myId) => {
    const [friends, invites, joins, calls] = await Promise.all([
      api<FriendRequestItem[]>('/friends/requests').catch(() => null),
      api<CommunityInviteItem[]>('/community-invitations/me').catch(() => null),
      api<JoinRequestItem[]>('/community-invitations/join-requests').catch(() => null),
      api<MissedCall[]>('/calls').catch(() => null),
    ]);
    const since = Date.now() - MISSED_WINDOW_MS;
    set((s) => ({
      loaded: true,
      friendRequests: friends
        ? friends.filter((f) => f.status === 'PENDING' && f.addressee?.id === myId)
        : s.friendRequests,
      invites: invites ?? s.invites,
      joinRequests: joins ?? s.joinRequests,
      missedCalls: calls
        ? calls
            .filter(
              (c) => c.status === 'missed' && c.direction === 'incoming' && new Date(c.createdAt).getTime() > since,
            )
            .slice(0, 5)
        : s.missedCalls,
    }));
  },

  drop: (kind, id) =>
    set((s) => ({
      friendRequests: kind === 'friend' ? s.friendRequests.filter((x) => x.id !== id) : s.friendRequests,
      invites: kind === 'invite' ? s.invites.filter((x) => x.id !== id) : s.invites,
      joinRequests: kind === 'join' ? s.joinRequests.filter((x) => x.id !== id) : s.joinRequests,
      missedCalls: kind === 'call' ? s.missedCalls.filter((x) => x.id !== id) : s.missedCalls,
    })),
}));

/** Nombre d'éléments à traiter (pastille de la cloche). */
export function usePendingCount() {
  return useActivityStore((s) => s.friendRequests.length + s.invites.length + s.joinRequests.length);
}
