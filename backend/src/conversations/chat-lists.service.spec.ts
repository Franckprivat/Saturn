import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ChatListsService, MAX_CHAT_LISTS } from './chat-lists.service';

function makePrisma() {
  return {
    chatList: {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(
        ({
          data,
        }: {
          data: {
            name: string;
            items: { create: { conversationId: string }[] };
          };
        }) =>
          Promise.resolve({
            id: 'l1',
            name: data.name,
            createdAt: new Date(),
            items: data.items.create,
          }),
      ),
      findUnique: jest.fn(),
    },
    conversationParticipant: {
      findMany: jest.fn().mockResolvedValue([{ conversationId: 'c1' }]),
    },
  };
}

describe('ChatListsService', () => {
  it("crée une liste avec seulement les discussions de l'utilisateur", async () => {
    const prisma = makePrisma();
    const service = new ChatListsService(prisma as never);
    const list = await service.create('me', '  Travail  ', ['c1', 'c2']);
    expect(list).toMatchObject({ name: 'Travail', conversationIds: ['c1'] });
  });

  it('refuse au-delà du maximum et les noms vides', async () => {
    const prisma = makePrisma();
    const service = new ChatListsService(prisma as never);
    await expect(service.create('me', '   ')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    prisma.chatList.count.mockResolvedValueOnce(MAX_CHAT_LISTS);
    await expect(service.create('me', 'Famille')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("ne touche pas à la liste d'un autre utilisateur", async () => {
    const prisma = makePrisma();
    prisma.chatList.findUnique.mockResolvedValue({ userId: 'someone' });
    const service = new ChatListsService(prisma as never);
    await expect(service.remove('me', 'l1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
