import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { ChatGateway } from './chat.gateway';
import { MessagesService } from '../messages/messages.service';
import { PushService } from '../push/push.service';
import { mockPrismaProvider } from '../../test/mock-providers';

describe('ChatGateway', () => {
  let gateway: ChatGateway;
  const push = { sendToUsers: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    push.sendToUsers.mockClear();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatGateway,
        mockPrismaProvider,
        { provide: MessagesService, useValue: {} },
        { provide: PushService, useValue: push },
      ],
    }).compile();

    gateway = module.get<ChatGateway>(ChatGateway);
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  it('notify : cloche pour les connectés, push pour les autres', async () => {
    const emit = jest.fn();
    const except = jest.fn(() => ({ emit }));
    const to = jest.fn(() => ({ emit, except }));
    // Seule « alice » a un socket connecté
    const fetchSockets = jest
      .fn()
      .mockResolvedValue([{ data: { user: { id: 'alice' } } }]);
    gateway.server = {
      to,
      in: jest.fn(() => ({ fetchSockets })),
    } as unknown as ChatGateway['server'];

    await gateway.notify(
      ['alice', 'bob'],
      { type: 'message', title: 'Carl', body: 'salut', href: '/chat' },
      { except: 'conv-1', tag: 'conv-1' },
    );

    expect(to).toHaveBeenCalledWith(['user:alice', 'user:bob']);
    expect(except).toHaveBeenCalledWith('conv-1');
    expect(emit).toHaveBeenCalledWith(
      'notification',
      expect.objectContaining({ title: 'Carl', body: 'salut' }),
    );
    expect(push.sendToUsers).toHaveBeenCalledWith(['bob'], {
      title: 'Carl',
      body: 'salut',
      href: '/chat',
      image: undefined,
      tag: 'conv-1',
    });
  });
});

describe('ChatGateway — send_message : toujours un accusé', () => {
  let gateway: ChatGateway;
  const saved = {
    id: 'm1',
    conversationId: 'conv-1',
    senderId: 'alice',
    isWhisper: false,
    whisperTo: [],
    content: 'Bonjour',
    type: 'MESSAGE',
  };
  const messages = {
    createMessage: jest.fn(),
    findByClientId: jest.fn(),
  };
  const emit = jest.fn();
  const to = jest.fn();
  const client = () =>
    ({ user: { id: 'alice' }, emit: jest.fn() }) as unknown as Parameters<
      ChatGateway['handleSendMessage']
    >[0];

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatGateway,
        mockPrismaProvider,
        { provide: MessagesService, useValue: messages },
        { provide: PushService, useValue: { sendToUsers: jest.fn() } },
      ],
    }).compile();
    gateway = module.get<ChatGateway>(ChatGateway);
    to.mockImplementation(() => ({ emit }));
    gateway.server = { to } as unknown as ChatGateway['server'];
  });

  it('renvoie le message enregistré même si la diffusion échoue ensuite', async () => {
    messages.createMessage.mockResolvedValue(saved);
    to.mockImplementation(() => {
      throw new Error('Redis indisponible');
    });
    await expect(
      gateway.handleSendMessage(client(), {
        conversationId: 'conv-1',
        content: 'Bonjour',
      }),
    ).resolves.toEqual(saved);
  });

  it('répond par une erreur à une requête vide (pas de silence)', async () => {
    await expect(
      gateway.handleSendMessage(
        client(),
        undefined as unknown as { conversationId: string },
      ),
    ).resolves.toEqual(expect.objectContaining({ status: 'error' }));
  });

  it('même clé d’envoi : renvoie le message existant sans le recréer ni le rediffuser', async () => {
    messages.findByClientId.mockResolvedValue(saved);
    await expect(
      gateway.handleSendMessage(client(), {
        conversationId: 'conv-1',
        content: 'Bonjour',
        clientId: 'cle-1',
      }),
    ).resolves.toEqual(saved);
    expect(messages.findByClientId).toHaveBeenCalledWith('alice', 'cle-1');
    expect(messages.createMessage).not.toHaveBeenCalled();
    expect(to).not.toHaveBeenCalled();
  });

  it('deux envois simultanés de la même clé : le second renvoie le premier', async () => {
    messages.findByClientId
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(saved);
    messages.createMessage.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      gateway.handleSendMessage(client(), {
        conversationId: 'conv-1',
        content: 'Bonjour',
        clientId: 'cle-1',
      }),
    ).resolves.toEqual(saved);
    expect(to).not.toHaveBeenCalled();
  });
});
