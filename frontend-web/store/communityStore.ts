import { create } from 'zustand';

export type CommunityRole = 'OWNER' | 'ADMIN' | 'MODERATOR' | 'MEMBER';
export type ChannelType = 'TEXT' | 'VOICE';

export interface CommunitySummary {
  id: string;
  name: string;
  description?: string | null;
  image?: string | null;
  myRole: CommunityRole;
  memberCount: number;
}

export interface Channel {
  id: string;
  name: string;
  type: ChannelType;
  categoryId: string | null;
  conversationId: string | null;
  position: number;
  /** Salon d'annonces : seule l'équipe y écrit */
  announcement?: boolean;
  topic?: string | null;
}

export interface ChannelCategory {
  id: string;
  name: string;
  position: number;
  channels: Channel[];
}

export interface CommunityMemberEntry {
  id: string;
  role: CommunityRole;
  joinedAt: string;
  /** En sourdine jusqu'à cette date (visible par l'équipe et l'intéressé) */
  mutedUntil?: string | null;
  user: { id: string; email: string; nickname: string; image?: string | null; avatarColor?: string | null };
}

/** Actions réglables par rôle (Réglages > Rôles et autorisations). */
export type PermissionAction =
  | 'invite' | 'createLink' | 'manageLinks' | 'approveRequests'
  | 'kick' | 'ban' | 'promote' | 'manageChannels' | 'mute' | 'reviewReports';

export interface CommunityDetail {
  id: string;
  name: string;
  description?: string | null;
  image?: string | null;
  ownerId: string;
  createdAt?: string;
  rules?: string | null;
  joinPolicy?: 'OPEN' | 'APPROVAL';
  myRole: CommunityRole;
  myPermissions?: Partial<Record<PermissionAction, boolean>>;
  pendingRequests?: number;
  openReports?: number;
  categories: ChannelCategory[];
  channels: Channel[];
  members: CommunityMemberEntry[];
}

interface CommunityState {
  communities: CommunitySummary[];
  currentCommunityId: string | null;
  currentChannelId: string | null;
  detail: CommunityDetail | null;
  voiceByChannel: Record<string, string[]>; // channelId -> userIds connectés
  setCommunities: (c: CommunitySummary[]) => void;
  setCurrentCommunity: (id: string | null) => void;
  setCurrentChannel: (id: string | null) => void;
  setDetail: (d: CommunityDetail | null) => void;
  setVoiceState: (channelId: string, users: string[]) => void;
  reset: () => void;
}

export const useCommunityStore = create<CommunityState>((set) => ({
  communities: [],
  currentCommunityId: null,
  currentChannelId: null,
  detail: null,
  voiceByChannel: {},
  setCommunities: (communities) => set({ communities }),
  setCurrentCommunity: (currentCommunityId) => set({ currentCommunityId }),
  setCurrentChannel: (currentChannelId) => set({ currentChannelId }),
  setDetail: (detail) => set({ detail }),
  setVoiceState: (channelId, users) =>
    set((s) => ({ voiceByChannel: { ...s.voiceByChannel, [channelId]: users } })),
  reset: () => set({ communities: [], currentCommunityId: null, currentChannelId: null, detail: null, voiceByChannel: {} }),
}));

export function canManage(role: CommunityRole): boolean {
  return role === 'OWNER' || role === 'ADMIN' || role === 'MODERATOR';
}
export function canAdmin(role: CommunityRole): boolean {
  return role === 'OWNER' || role === 'ADMIN';
}

export const ROLE_LABELS: Record<CommunityRole, string> = {
  OWNER: 'Propriétaire',
  ADMIN: 'Admin',
  MODERATOR: 'Modérateur',
  MEMBER: 'Membre',
};

export const ROLE_COLORS: Record<CommunityRole, string> = {
  OWNER: '#F59E0B',
  ADMIN: '#EF4444',
  MODERATOR: '#10B981',
  MEMBER: '#64748B',
};

const RANKS: Record<CommunityRole, number> = { OWNER: 3, ADMIN: 2, MODERATOR: 1, MEMBER: 0 };
export function roleRank(role: CommunityRole): number { return RANKS[role]; }

/** Droit de l'utilisateur sur une action (repli sur les rôles si le serveur est ancien). */
export function can(detail: Pick<CommunityDetail, 'myRole' | 'myPermissions'>, action: PermissionAction): boolean {
  const v = detail.myPermissions?.[action];
  if (typeof v === 'boolean') return v;
  const fallback: Record<PermissionAction, CommunityRole> = {
    invite: 'MEMBER', createLink: 'MODERATOR', manageLinks: 'ADMIN', approveRequests: 'MODERATOR',
    kick: 'MODERATOR', ban: 'ADMIN', promote: 'ADMIN', manageChannels: 'MODERATOR', mute: 'MODERATOR', reviewReports: 'MODERATOR',
  };
  return RANKS[detail.myRole] >= RANKS[fallback[action]];
}
