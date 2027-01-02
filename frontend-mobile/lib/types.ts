/** Types des réponses du backend (mêmes formes que frontend-web/store/chatStore.ts). */

export interface ChatUser {
  id: string;
  email?: string;
  nickname: string;
  image?: string | null;
  avatarColor?: string | null;
  lastSeenAt?: string | null;
  bio?: string | null;
  /** Liste d'amis uniquement : date à laquelle vous êtes devenus amis. */
  friendsSince?: string;
}

/** Personne suggérée : amis en commun, groupes et communautés partagés. */
export interface FriendSuggestion {
  user: ChatUser;
  mutualFriends: { count: number; preview: ChatUser[] };
  sharedCommunities: { count: number; names: string[] };
  sharedGroups: { count: number };
}

export interface MessageReaction {
  id: string;
  emoji: string;
  userId: string;
  user?: { id: string; nickname: string };
}

export interface ChatMessage {
  id: string;
  content: string;
  createdAt: string;
  editedAt?: string | null;
  conversationId: string;
  senderId?: string;
  sender: ChatUser;
  fileUrl?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  isWhisper?: boolean;
  whisperTo?: string[];
  type?: 'MESSAGE' | 'SYSTEM' | 'INVITE' | 'PROFILE' | 'POLL';
  metadata?: Record<string, unknown> | null;
  deletedAt?: string | null;
  replyToId?: string | null;
  replyTo?: ChatMessage | null;
  reactions?: MessageReaction[];
  readBy?: { userId: string; readAt: string }[];
  deliveredTo?: { userId: string; deliveredAt: string }[];
  /** Sondage : un vote par option choisie */
  pollVotes?: { userId: string; optionId: string }[];
  /** Message éphémère : disparaît à cette date */
  expiresAt?: string | null;
}

export interface PollData {
  question: string;
  options: { id: string; text: string }[];
  multiple: boolean;
}

/** Réglages personnels d'une discussion (visibles par soi seul). */
export interface ConversationSettings {
  pinnedAt: string | null;
  mutedUntil: string | null;
  archivedAt: string | null;
  /** Discussion favorite (filtre « Favoris ») */
  favoriteAt?: string | null;
  /** Discussion verrouillée : rangée à part, ouverte avec le code secret */
  lockedAt?: string | null;
  /** Discussion effacée pour soi à cette date */
  clearedAt?: string | null;
  /** Thème de la discussion, pour soi seul (null = thème par défaut) */
  themeWallpaper?: string | null;
  themeBubble?: string | null;
}

export function isMuted(s: ConversationSettings | null | undefined) {
  return !!s?.mutedUntil && new Date(s.mutedUntil).getTime() > Date.now();
}

export interface ScheduledMessage {
  id: string;
  content: string;
  sendAt: string;
}

export interface Conversation {
  id: string;
  createdAt: string;
  type: 'DM' | 'GROUP' | 'CHANNEL';
  name?: string | null;
  description?: string | null;
  image?: string | null;
  /** Créateur d'un groupe : propriétaire, seul à gérer les autres admins. */
  creatorId?: string | null;
  lastMessageAt?: string | null;
  participants: { user: ChatUser; role?: 'ADMIN' | 'MEMBER' | string }[];
  messages?: ChatMessage[];
  mySettings?: ConversationSettings | null;
  /** Messages éphémères : durée de vie des nouveaux messages (secondes) */
  disappearingSeconds?: number | null;
}

export interface MessagesPage {
  messages: ChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface Friendship {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'BLOCKED';
  requesterId: string;
  addresseeId: string;
  createdAt: string;
  requester: ChatUser;
  addressee: ChatUser;
}

export type CommunityRole = 'OWNER' | 'ADMIN' | 'MODERATOR' | 'MEMBER';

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
  type: 'TEXT' | 'VOICE';
  position: number;
  categoryId?: string | null;
  conversationId?: string | null;
  /** Salon d'annonces : seule l'équipe y écrit */
  announcement?: boolean;
  topic?: string | null;
}

/** Actions réglables par rôle dans une communauté. */
export type CommunityPermission =
  | 'invite' | 'createLink' | 'manageLinks' | 'approveRequests'
  | 'kick' | 'ban' | 'promote' | 'manageChannels' | 'mute' | 'reviewReports';

export interface CommunityDetail {
  id: string;
  name: string;
  description?: string | null;
  image?: string | null;
  myRole: CommunityRole;
  ownerId?: string;
  createdAt?: string;
  rules?: string | null;
  myPermissions?: Partial<Record<CommunityPermission, boolean>>;
  pendingRequests?: number;
  openReports?: number;
  categories: { id: string; name: string; position: number; channels: Channel[] }[];
  channels: Channel[];
  members: { id: string; role: CommunityRole; joinedAt?: string; mutedUntil?: string | null; user: ChatUser }[];
}

export interface Profile extends ChatUser {
  email: string;
  name?: string;
  bio?: string | null;
  /** Thème par défaut des discussions : fond (`preset:`, `color:` ou `url:`) et couleur des messages. */
  chatWallpaper?: string | null;
  chatBubble?: string | null;
  socialLinks?: Record<string, string> | null;
  firstName?: string | null;
  lastName?: string | null;
  /** Date d'inscription (« Membre depuis ») */
  createdAt?: string;
}
