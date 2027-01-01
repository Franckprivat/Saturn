import { ChatGateway } from './chat.gateway';

/**
 * Appels de groupe : petit faux serveur Socket.IO (salles en mémoire) pour
 * vérifier la sonnerie, l'entrée dans l'appel, la limite et le signaling.
 */
type FakeSocket = {
  id: string;
  user: { id: string; email: string };
  data: Record<string, unknown>;
  rooms: Set<string>;
  join: (room: string) => Promise<void>;
  leave: (room: string) => Promise<void>;
};

function setup(members = ['alice', 'bob', 'carl']) {
  const sockets: FakeSocket[] = [];
  const emits: {
    to: string[];
    event: string;
    payload: Record<string, unknown> & { peer?: unknown };
  }[] = [];
  const inRoom = (room: string) =>
    sockets.filter((s) => s.rooms.has(room) || s.id === room);
  const server = {
    to: (target: string | string[]) => ({
      emit: (event: string, payload: Record<string, unknown>) =>
        emits.push({ to: ([] as string[]).concat(target), event, payload }),
    }),
    in: (room: string) => ({
      fetchSockets: () =>
        Promise.resolve(inRoom(room).map((s) => ({ id: s.id, data: s.data }))),
      socketsLeave: (r: string) =>
        inRoom(room).forEach((s) => s.rooms.delete(r)),
    }),
  };
  const prisma = {
    conversation: {
      findUnique: jest.fn(() =>
        Promise.resolve({
          type: 'GROUP',
          name: 'Les potes',
          image: null,
          participants: members.map((userId) => ({ userId })),
        }),
      ),
    },
    user: {
      findUnique: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve({ nickname: where.id.toUpperCase(), image: null }),
      ),
    },
  };
  const gateway = new ChatGateway(prisma as never, {} as never, {} as never);
  gateway.server = server as unknown as ChatGateway['server'];
  let n = 0;
  const connect = (userId: string): FakeSocket => {
    const s: FakeSocket = {
      id: `s${++n}`,
      user: { id: userId, email: `${userId}@x` },
      data: {},
      rooms: new Set([`user:${userId}`]),
      join: (room) => Promise.resolve(void s.rooms.add(room)),
      leave: (room) => Promise.resolve(void s.rooms.delete(room)),
    };
    sockets.push(s);
    return s;
  };
  return { gateway, connect, emits, prisma };
}

describe('Appels de groupe', () => {
  it('lancer un appel fait sonner les autres membres', async () => {
    const { gateway, connect, emits } = setup();
    const alice = connect('alice');
    const res = await gateway.handleGroupCallStart(alice as never, {
      conversationId: 'g1',
      callType: 'video',
    });
    expect(res).toEqual({ ok: true, callType: 'video', peers: [] });
    const ring = emits.find((e) => e.event === 'group_call_incoming');
    expect(ring?.to).toEqual(['user:bob', 'user:carl']);
    expect(ring?.payload).toMatchObject({
      conversationId: 'g1',
      callType: 'video',
      callerName: 'ALICE',
      groupName: 'Les potes',
    });
    const state = emits.filter((e) => e.event === 'group_call_state').pop();
    expect(state?.payload).toMatchObject({
      active: true,
      participantIds: ['alice'],
    });
  });

  it('rejoindre renvoie les présents et les prévient ; lancer un appel déjà en cours le rejoint', async () => {
    const { gateway, connect, emits } = setup();
    const alice = connect('alice');
    const bob = connect('bob');
    await gateway.handleGroupCallStart(alice as never, {
      conversationId: 'g1',
      callType: 'audio',
    });
    const res = await gateway.handleGroupCallStart(bob as never, {
      conversationId: 'g1',
      callType: 'video',
    });
    expect(res).toMatchObject({
      ok: true,
      callType: 'audio',
      peers: [{ socketId: alice.id, userId: 'alice', name: 'ALICE' }],
    });
    const joined = emits.find((e) => e.event === 'group_call_peer_joined');
    expect(joined?.to).toEqual(['gcall:g1']);
    expect(joined?.payload.peer).toMatchObject({ socketId: bob.id });
    // Une seule sonnerie : celle d'Alice
    expect(emits.filter((e) => e.event === 'group_call_incoming')).toHaveLength(
      1,
    );
  });

  it('refuse les non-membres et les conversations qui ne sont pas des groupes', async () => {
    const { gateway, connect, prisma } = setup();
    const eve = connect('eve');
    expect(
      await gateway.handleGroupCallStart(eve as never, {
        conversationId: 'g1',
        callType: 'audio',
      }),
    ).toEqual({ ok: false, error: 'forbidden' });
    prisma.conversation.findUnique.mockResolvedValueOnce({
      type: 'DM',
      participants: [{ userId: 'eve' }],
    } as never);
    expect(
      await gateway.handleGroupCallStart(eve as never, {
        conversationId: 'g1',
        callType: 'audio',
      }),
    ).toEqual({ ok: false, error: 'forbidden' });
  });

  it('rejoindre un appel terminé ou plein échoue', async () => {
    const members = Array.from({ length: 10 }, (_, i) => `u${i}`);
    const { gateway, connect } = setup(members);
    const first = connect('u0');
    expect(
      await gateway.handleGroupCallJoin(first as never, {
        conversationId: 'g1',
      }),
    ).toEqual({ ok: false, error: 'ended' });
    await gateway.handleGroupCallStart(first as never, {
      conversationId: 'g1',
      callType: 'audio',
    });
    for (let i = 1; i < 8; i++) {
      const res = await gateway.handleGroupCallJoin(connect(`u${i}`) as never, {
        conversationId: 'g1',
      });
      expect(res).toMatchObject({ ok: true });
    }
    expect(
      await gateway.handleGroupCallJoin(connect('u8') as never, {
        conversationId: 'g1',
      }),
    ).toEqual({ ok: false, error: 'full' });
  });

  it("le signaling ne va qu'aux participants de l'appel", async () => {
    const { gateway, connect, emits } = setup();
    const alice = connect('alice');
    const bob = connect('bob');
    const carl = connect('carl');
    await gateway.handleGroupCallStart(alice as never, {
      conversationId: 'g1',
      callType: 'audio',
    });
    await gateway.handleGroupCallJoin(bob as never, { conversationId: 'g1' });
    emits.length = 0;
    await gateway.handleGroupCallSignal(bob as never, {
      conversationId: 'g1',
      to: alice.id,
      signal: { description: { type: 'offer', sdp: 'x' } },
    });
    expect(emits).toEqual([
      {
        to: [alice.id],
        event: 'group_call_signal',
        payload: {
          conversationId: 'g1',
          from: bob.id,
          signal: { description: { type: 'offer', sdp: 'x' } },
        },
      },
    ]);
    emits.length = 0;
    // Carl n'est pas dans l'appel : ni envoyer, ni recevoir
    await gateway.handleGroupCallSignal(carl as never, {
      conversationId: 'g1',
      to: alice.id,
      signal: {},
    });
    await gateway.handleGroupCallSignal(bob as never, {
      conversationId: 'g1',
      to: carl.id,
      signal: {},
    });
    expect(emits).toEqual([]);
  });

  it("quitter prévient les autres et le dernier départ termine l'appel", async () => {
    const { gateway, connect, emits } = setup();
    const alice = connect('alice');
    const bob = connect('bob');
    await gateway.handleGroupCallStart(alice as never, {
      conversationId: 'g1',
      callType: 'audio',
    });
    await gateway.handleGroupCallJoin(bob as never, { conversationId: 'g1' });
    await gateway.handleGroupCallLeave(alice as never, {
      conversationId: 'g1',
    });
    expect(
      emits.find((e) => e.event === 'group_call_peer_left')?.payload,
    ).toEqual({
      conversationId: 'g1',
      socketId: alice.id,
    });
    await gateway.handleGroupCallLeave(bob as never, { conversationId: 'g1' });
    const state = emits.filter((e) => e.event === 'group_call_state').pop();
    expect(state?.payload).toMatchObject({ active: false, participantIds: [] });
  });

  it("la même personne sur un autre appareil remplace l'ancien", async () => {
    const { gateway, connect, emits } = setup();
    const alice = connect('alice');
    const bob1 = connect('bob');
    const bob2 = connect('bob');
    await gateway.handleGroupCallStart(alice as never, {
      conversationId: 'g1',
      callType: 'audio',
    });
    await gateway.handleGroupCallJoin(bob1 as never, { conversationId: 'g1' });
    const res = await gateway.handleGroupCallJoin(bob2 as never, {
      conversationId: 'g1',
    });
    expect(res).toMatchObject({ peers: [{ socketId: alice.id }] });
    expect(
      emits.some((e) => e.event === 'group_call_moved' && e.to[0] === bob1.id),
    ).toBe(true);
    expect(bob1.rooms.has('gcall:g1')).toBe(false);
  });
});
