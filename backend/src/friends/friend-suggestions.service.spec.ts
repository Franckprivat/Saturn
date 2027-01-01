import { FriendSuggestionsService } from './friend-suggestions.service';
import type { PrismaService } from '../prisma/prisma.service';

type Friendship = {
  requesterId: string;
  addresseeId: string;
  status: 'PENDING' | 'ACCEPTED' | 'BLOCKED';
};

/**
 * Fausse base en mémoire : ne gère que les filtres utilisés par le service.
 */
function fakePrisma(data: {
  users: string[];
  friendships: Friendship[];
  communities?: { id: string; name: string; members: string[] }[];
  groups?: { id: string; members: string[]; type?: string }[];
  dismissed?: { userId: string; dismissedId: string }[];
}) {
  const communities = data.communities ?? [];
  const groups = data.groups ?? [];
  const dismissed = data.dismissed ?? [];
  const inList = (v: string, f?: { in?: string[] }) =>
    !f?.in || f.in.includes(v);

  const matchFriendship = (
    f: Friendship,
    where: {
      status?: string;
      OR?: Record<string, string | { in: string[] }>[];
    },
  ) =>
    (!where.status || f.status === where.status) &&
    (!where.OR ||
      where.OR.some((cond) =>
        Object.entries(cond).every(([k, v]) =>
          typeof v === 'string'
            ? f[k as keyof Friendship] === v
            : v.in.includes(f[k as keyof Friendship]),
        ),
      ));

  const communityMembers = communities.flatMap((c) =>
    c.members.map((userId) => ({
      communityId: c.id,
      userId,
      community: { name: c.name },
    })),
  );
  const participants = groups.flatMap((g) =>
    g.members.map((userId) => ({
      conversationId: g.id,
      userId,
      type: g.type ?? 'GROUP',
    })),
  );

  return {
    friendship: {
      findMany: ({ where }: { where: Parameters<typeof matchFriendship>[1] }) =>
        Promise.resolve(
          data.friendships.filter((f) => matchFriendship(f, where)),
        ),
    },
    friendSuggestionDismissal: {
      findMany: ({ where }: { where: { userId: string } }) =>
        Promise.resolve(dismissed.filter((d) => d.userId === where.userId)),
      upsert: jest.fn().mockResolvedValue({}),
    },
    communityMember: {
      findMany: ({
        where,
      }: {
        where: {
          userId?: string | { notIn: string[] };
          communityId?: { in: string[] };
        };
      }) =>
        Promise.resolve(
          communityMembers.filter(
            (m) =>
              (typeof where.userId !== 'string' || m.userId === where.userId) &&
              (typeof where.userId !== 'object' ||
                !where.userId.notIn.includes(m.userId)) &&
              inList(m.communityId, where.communityId),
          ),
        ),
    },
    conversationParticipant: {
      findMany: ({
        where,
      }: {
        where: {
          userId?: string | { notIn: string[] };
          conversationId?: { in: string[] };
          conversation?: { type: string };
        };
      }) =>
        Promise.resolve(
          participants.filter(
            (p) =>
              (typeof where.userId !== 'string' || p.userId === where.userId) &&
              (typeof where.userId !== 'object' ||
                !where.userId.notIn.includes(p.userId)) &&
              inList(p.conversationId, where.conversationId) &&
              (!where.conversation || p.type === where.conversation.type),
          ),
        ),
    },
    user: {
      findMany: ({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(
          data.users
            .filter((id) => where.id.in.includes(id))
            .map((id) => ({
              id,
              nickname: id,
              image: null,
              avatarColor: null,
              bio: null,
            })),
        ),
      findUnique: jest.fn().mockResolvedValue({ id: 'x' }),
    },
  } as unknown as PrismaService;
}

const accepted = (a: string, b: string): Friendship => ({
  requesterId: a,
  addresseeId: b,
  status: 'ACCEPTED',
});

describe('FriendSuggestionsService', () => {
  it("propose les amis de mes amis, triés par nombre d'amis en commun", async () => {
    const service = new FriendSuggestionsService(
      fakePrisma({
        users: ['me', 'a', 'b', 'c', 'd'],
        friendships: [
          accepted('me', 'a'),
          accepted('b', 'me'),
          accepted('a', 'c'),
          accepted('b', 'c'),
          accepted('a', 'd'),
          accepted('a', 'b'),
        ],
      }),
    );
    const res = await service.getSuggestions('me');
    expect(res.map((s) => s.user.id)).toEqual(['c', 'd']);
    expect(res[0].mutualFriends.count).toBe(2);
    expect(res[0].mutualFriends.preview.map((u) => u.id).sort()).toEqual([
      'a',
      'b',
    ]);
  });

  it('exclut les amis, demandes en attente, blocages et suggestions masquées', async () => {
    const service = new FriendSuggestionsService(
      fakePrisma({
        users: ['me', 'a', 'p', 'q', 'r', 's', 'ok'],
        friendships: [
          accepted('me', 'a'),
          { requesterId: 'me', addresseeId: 'p', status: 'PENDING' },
          { requesterId: 'q', addresseeId: 'me', status: 'PENDING' },
          { requesterId: 'r', addresseeId: 'me', status: 'BLOCKED' },
          accepted('a', 'p'),
          accepted('a', 'q'),
          accepted('a', 'r'),
          accepted('a', 's'),
          accepted('a', 'ok'),
        ],
        dismissed: [{ userId: 'me', dismissedId: 's' }],
      }),
    );
    const res = await service.getSuggestions('me');
    expect(res.map((s) => s.user.id)).toEqual(['ok']);
  });

  it('tient compte des groupes et communautés partagés', async () => {
    const service = new FriendSuggestionsService(
      fakePrisma({
        users: ['me', 'g', 'k', 'x'],
        friendships: [],
        communities: [
          { id: 'c1', name: 'Jardinage', members: ['me', 'k', 'g'] },
          { id: 'c2', name: 'Cuisine', members: ['x', 'k'] },
        ],
        groups: [
          { id: 'grp', members: ['me', 'g'] },
          // Un salon de communauté n'est pas un groupe privé
          { id: 'chan', members: ['me', 'x'], type: 'CHANNEL' },
        ],
      }),
    );
    const res = await service.getSuggestions('me');
    expect(res.map((s) => s.user.id)).toEqual(['g', 'k']);
    expect(res[0].sharedGroups.count).toBe(1);
    expect(res[0].sharedCommunities).toEqual({
      count: 1,
      names: ['Jardinage'],
    });
  });

  it("ne renvoie rien à quelqu'un sans lien", async () => {
    const service = new FriendSuggestionsService(
      fakePrisma({ users: ['me', 'z'], friendships: [] }),
    );
    expect(await service.getSuggestions('me')).toEqual([]);
  });
});
