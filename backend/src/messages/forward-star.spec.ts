import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { MessagesService } from './messages.service';
import type { PrismaService } from '../prisma/prisma.service';

type Data = Record<string, unknown>;

/** Prisma simulé : Alice peut écrire dans c1 et c2, pas dans c3. */
function makePrisma(source: Record<string, unknown>) {
  const created: Data[] = [];
  const prisma = {
    conversation: {
      findUnique: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve({
          id: where.id,
          type: 'GROUP',
          communityId: null,
          participants: [],
        }),
      ),
    },
    conversationParticipant: {
      count: jest.fn(({ where }: { where: { conversationId: string } }) =>
        Promise.resolve(
          ['c0', 'c1', 'c2'].includes(where.conversationId) ? 1 : 0,
        ),
      ),
    },
    message: {
      findUnique: jest.fn(() => Promise.resolve(source)),
      create: jest.fn(({ data }: { data: Data }) => {
        created.push(data);
        return Promise.resolve({ id: `new-${created.length}`, ...data });
      }),
    },
    starredMessage: {
      upsert: jest.fn(() => Promise.resolve({})),
      deleteMany: jest.fn(() => Promise.resolve({ count: 1 })),
    },
  };
  return { prisma, created, db: prisma as unknown as PrismaService };
}

const baseMessage = {
  id: 'm1',
  conversationId: 'c0',
  senderId: 'bob',
  content: 'Salut',
  fileUrl: '/uploads/photo.jpg',
  fileName: 'photo.jpg',
  fileType: 'image/jpeg',
  isWhisper: false,
  whisperTo: [],
  type: 'MESSAGE',
  metadata: null,
  deletedAt: null,
};

describe('transfert de message', () => {
  it('recopie texte et pièce jointe et marque le message « transféré »', async () => {
    const { db, created } = makePrisma(baseMessage);
    const service = new MessagesService(db);
    const result = await service.forwardMessage('alice', 'm1', [
      'c1',
      'c2',
      'c1',
    ]);
    expect(result).toHaveLength(2);
    expect(created.map((d) => d.conversationId)).toEqual(['c1', 'c2']);
    expect(created[0]).toMatchObject({
      senderId: 'alice',
      content: 'Salut',
      fileUrl: '/uploads/photo.jpg',
      metadata: { forwarded: true },
    });
  });

  it("n'écrit rien si une des discussions n'est pas accessible", async () => {
    const { db, created } = makePrisma(baseMessage);
    const service = new MessagesService(db);
    await expect(
      service.forwardMessage('alice', 'm1', ['c1', 'c3']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(created).toHaveLength(0);
  });

  it('refuse les chuchotements, les messages supprimés et les listes vides', async () => {
    const whisper = makePrisma({
      ...baseMessage,
      isWhisper: true,
      senderId: 'alice',
      whisperTo: ['bob'],
    });
    await expect(
      new MessagesService(whisper.db).forwardMessage('alice', 'm1', ['c1']),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const deleted = makePrisma({ ...baseMessage, deletedAt: new Date() });
    await expect(
      new MessagesService(deleted.db).forwardMessage('alice', 'm1', ['c1']),
    ).rejects.toBeInstanceOf(BadRequestException);

    const ok = makePrisma(baseMessage);
    await expect(
      new MessagesService(ok.db).forwardMessage('alice', 'm1', []),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      new MessagesService(ok.db).forwardMessage('alice', 'm1', [
        'a',
        'b',
        'c',
        'd',
        'e',
        'f',
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('messages importants (étoile)', () => {
  it('marque et retire l’étoile pour l’utilisateur seulement', async () => {
    const { prisma, db } = makePrisma(baseMessage);
    const service = new MessagesService(db);
    await expect(service.starMessage('m1', 'alice')).resolves.toEqual({
      messageId: 'm1',
      starred: true,
    });
    expect(prisma.starredMessage.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: { userId: 'alice', messageId: 'm1' },
      }),
    );
    await service.unstarMessage('m1', 'alice');
    expect(prisma.starredMessage.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'alice', messageId: 'm1' },
    });
  });

  it("refuse un chuchotement qu'on ne peut pas voir", async () => {
    const { db } = makePrisma({
      ...baseMessage,
      isWhisper: true,
      whisperTo: ['carol'],
    });
    await expect(
      new MessagesService(db).starMessage('m1', 'alice'),
    ).rejects.toThrow();
  });
});
