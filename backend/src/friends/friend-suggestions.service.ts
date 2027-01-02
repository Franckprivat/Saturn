import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Nombre de suggestions renvoyées au maximum. */
/** Suggestions d'amis : amis en commun, groupes et communautés partagés. */
const MAX_SUGGESTIONS = 20;
/** Borne sur les membres lus par communauté / groupe : évite de tout charger dans une grande communauté. */
const MAX_MEMBERS_SCANNED = 2000;

/** Poids des liens : un ami en commun compte plus qu'un groupe partagé, lui-même plus qu'une communauté. */
const WEIGHT = { mutualFriend: 3, sharedGroup: 2, sharedCommunity: 1 };

const userSelect = {
  id: true,
  nickname: true,
  image: true,
  avatarColor: true,
  bio: true,
} as const;

type Candidate = {
  mutualFriendIds: Set<string>;
  communityIds: Set<string>;
  groupIds: Set<string>;
};

export type FriendSuggestion = {
  user: {
    id: string;
    nickname: string | null;
    image: string | null;
    avatarColor: string | null;
    bio: string | null;
  };
  mutualFriends: {
    count: number;
    preview: {
      id: string;
      nickname: string | null;
      image: string | null;
      avatarColor: string | null;
    }[];
  };
  sharedCommunities: { count: number; names: string[] };
  sharedGroups: { count: number };
};

/**
 * Suggestions d'amis « personnes que tu connais peut-être » : pas de carnet
 * d'adresses ni de numéro de téléphone, seulement les liens déjà présents dans
 * Saturn (amis en commun, groupes et communautés partagés).
 */
@Injectable()
export class FriendSuggestionsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSuggestions(userId: string): Promise<FriendSuggestion[]> {
    // Toute relation existante (ami, demande dans un sens ou l'autre, blocage)
    // exclut la personne, tout comme une suggestion déjà masquée.
    const [relations, dismissed] = await Promise.all([
      this.prisma.friendship.findMany({
        where: { OR: [{ requesterId: userId }, { addresseeId: userId }] },
        select: { requesterId: true, addresseeId: true, status: true },
      }),
      this.prisma.friendSuggestionDismissal.findMany({
        where: { userId },
        select: { dismissedId: true },
      }),
    ]);

    const other = (f: { requesterId: string; addresseeId: string }) =>
      f.requesterId === userId ? f.addresseeId : f.requesterId;
    const friendIds = relations
      .filter((f) => f.status === 'ACCEPTED')
      .map(other);
    const excluded = new Set<string>([
      userId,
      ...relations.map(other),
      ...dismissed.map((d) => d.dismissedId),
    ]);

    const [friendsOfFriends, myCommunities, myGroups] = await Promise.all([
      friendIds.length
        ? this.prisma.friendship.findMany({
            where: {
              status: 'ACCEPTED',
              OR: [
                { requesterId: { in: friendIds } },
                { addresseeId: { in: friendIds } },
              ],
            },
            select: { requesterId: true, addresseeId: true },
          })
        : Promise.resolve([]),
      this.prisma.communityMember.findMany({
        where: { userId },
        select: { communityId: true, community: { select: { name: true } } },
      }),
      this.prisma.conversationParticipant.findMany({
        where: { userId, conversation: { type: 'GROUP' } },
        select: { conversationId: true },
      }),
    ]);

    const communityIds = myCommunities.map((m) => m.communityId);
    const groupIds = myGroups.map((g) => g.conversationId);
    const communityNames = new Map(
      myCommunities.map((m) => [m.communityId, m.community.name]),
    );

    const [communityPeers, groupPeers] = await Promise.all([
      communityIds.length
        ? this.prisma.communityMember.findMany({
            where: {
              communityId: { in: communityIds },
              userId: { notIn: [...excluded] },
            },
            select: { communityId: true, userId: true },
            take: MAX_MEMBERS_SCANNED,
          })
        : Promise.resolve([]),
      groupIds.length
        ? this.prisma.conversationParticipant.findMany({
            where: {
              conversationId: { in: groupIds },
              userId: { notIn: [...excluded] },
            },
            select: { conversationId: true, userId: true },
            take: MAX_MEMBERS_SCANNED,
          })
        : Promise.resolve([]),
    ]);

    const candidates = new Map<string, Candidate>();
    const candidate = (id: string) => {
      let c = candidates.get(id);
      if (!c) {
        c = {
          mutualFriendIds: new Set(),
          communityIds: new Set(),
          groupIds: new Set(),
        };
        candidates.set(id, c);
      }
      return c;
    };

    const friendSet = new Set(friendIds);
    for (const f of friendsOfFriends) {
      // L'un des deux est mon ami, l'autre le candidat (exclu s'il s'agit de moi ou d'un ami)
      const [friend, person] = friendSet.has(f.requesterId)
        ? [f.requesterId, f.addresseeId]
        : [f.addresseeId, f.requesterId];
      if (excluded.has(person)) continue;
      candidate(person).mutualFriendIds.add(friend);
    }
    for (const m of communityPeers) {
      if (!excluded.has(m.userId))
        candidate(m.userId).communityIds.add(m.communityId);
    }
    for (const p of groupPeers) {
      if (!excluded.has(p.userId))
        candidate(p.userId).groupIds.add(p.conversationId);
    }

    const score = (c: Candidate) =>
      c.mutualFriendIds.size * WEIGHT.mutualFriend +
      c.groupIds.size * WEIGHT.sharedGroup +
      c.communityIds.size * WEIGHT.sharedCommunity;

    const ranked = [...candidates.entries()]
      .sort(
        ([idA, a], [idB, b]) => score(b) - score(a) || idA.localeCompare(idB),
      )
      .slice(0, MAX_SUGGESTIONS);
    if (!ranked.length) return [];

    // Profils des candidats et aperçu (3 max) de leurs amis en commun
    const previewIds = new Set<string>();
    for (const [, c] of ranked)
      [...c.mutualFriendIds].slice(0, 3).forEach((id) => previewIds.add(id));
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...ranked.map(([id]) => id), ...previewIds] } },
      select: userSelect,
    });
    const byId = new Map(users.map((u) => [u.id, u]));

    return ranked
      .filter(([id]) => byId.has(id))
      .map(([id, c]) => ({
        user: byId.get(id)!,
        mutualFriends: {
          count: c.mutualFriendIds.size,
          preview: [...c.mutualFriendIds]
            .slice(0, 3)
            .map((fid) => byId.get(fid))
            .filter((u) => !!u)
            .map(({ id, nickname, image, avatarColor }) => ({
              id,
              nickname,
              image,
              avatarColor,
            })),
        },
        sharedCommunities: {
          count: c.communityIds.size,
          names: [...c.communityIds]
            .slice(0, 2)
            .map((cid) => communityNames.get(cid) ?? ''),
        },
        sharedGroups: { count: c.groupIds.size },
      }));
  }

  /** « Masquer » : la personne n'est plus suggérée (la recherche la trouve toujours). */
  async dismiss(userId: string, dismissedId: string) {
    if (userId === dismissedId) {
      throw new ForbiddenException('Action impossible');
    }
    const target = await this.prisma.user.findUnique({
      where: { id: dismissedId },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('Utilisateur introuvable');
    await this.prisma.friendSuggestionDismissal.upsert({
      where: { userId_dismissedId: { userId, dismissedId } },
      create: { userId, dismissedId },
      update: {},
    });
    return { ok: true };
  }
}
