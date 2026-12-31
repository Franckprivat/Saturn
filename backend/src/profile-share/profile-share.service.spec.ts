import { GoneException, NotFoundException } from '@nestjs/common';
import { ProfileShareService, QR_TTL_MS } from './profile-share.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { FriendsService } from '../friends/friends.service';
import type { MessagesService } from '../messages/messages.service';

const OWNER = {
  id: 'owner',
  nickname: 'Franck',
  name: 'Franck',
  email: 'f@example.com',
  image: null,
  avatarColor: null,
  bio: 'Salut',
};

function setup() {
  const users: Record<string, { shareToken: string | null }> = {
    owner: { shareToken: null },
  };
  const prisma = {
    user: {
      findUnique: jest.fn(
        ({ where }: { where: { id?: string; shareToken?: string } }) => {
          if (where.id) return Promise.resolve(users[where.id] ?? null);
          const ok = where.shareToken === users.owner.shareToken;
          return Promise.resolve(ok ? OWNER : null);
        },
      ),
      update: jest.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: { shareToken: string };
        }) => {
          users[where.id].shareToken = data.shareToken;
          return Promise.resolve({});
        },
      ),
    },
    friendship: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const friends = {
    sendFriendRequest: jest.fn().mockResolvedValue({ status: 'PENDING' }),
  };
  const service = new ProfileShareService(
    prisma as unknown as PrismaService,
    friends as unknown as FriendsService,
    {} as MessagesService,
  );
  return { service, prisma, friends };
}

describe('ProfileShareService', () => {
  afterEach(() => jest.useRealTimers());

  it('garde le même lien tant qu’on ne le réinitialise pas', async () => {
    const { service } = setup();
    const a = await service.getLink('owner');
    const b = await service.getLink('owner');
    expect(a.token).toBe(b.token);
    expect(a.url).toMatch(/\/u\/[A-Za-z0-9_-]{12}$/);
  });

  it('crée un QR code différent à chaque fois, lisible sans session', async () => {
    jest.useFakeTimers();
    const { service } = setup();
    const q1 = await service.createQr('owner');
    jest.advanceTimersByTime(1000);
    const q2 = await service.createQr('owner');
    expect(q1.token).not.toBe(q2.token);
    const seen = await service.resolve(q1.token);
    expect(seen).toEqual({
      nickname: 'Franck',
      image: null,
      avatarColor: null,
      bio: 'Salut',
    });
  });

  it('refuse un QR code expiré, mais laisse un délai pour finir l’ajout', async () => {
    jest.useFakeTimers();
    const { service, friends } = setup();
    const qr = await service.createQr('owner');
    jest.advanceTimersByTime(QR_TTL_MS + 2000);
    await expect(service.resolve(qr.token)).rejects.toBeInstanceOf(
      GoneException,
    );
    await expect(service.addFriend(qr.token, 'viewer')).resolves.toEqual({
      ownerId: 'owner',
      status: 'PENDING',
    });
    expect(friends.sendFriendRequest).toHaveBeenCalledWith('viewer', 'owner');
  });

  it('refuse une signature modifiée', async () => {
    const { service } = setup();
    const qr = await service.createQr('owner');
    const [link, exp] = qr.token.split('.');
    const forged = `${link}.${(parseInt(exp, 36) + 9999).toString(36)}.${qr.token.split('.')[2]}`;
    await expect(service.resolve(forged)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('réinitialiser le lien invalide l’ancien lien et les QR codes affichés', async () => {
    const { service } = setup();
    const link = await service.getLink('owner');
    const qr = await service.createQr('owner');
    await service.resetLink('owner');
    await expect(service.resolve(link.token)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.resolve(qr.token)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('cache le profil à quelqu’un que son propriétaire a bloqué', async () => {
    const { service, prisma } = setup();
    const link = await service.getLink('owner');
    prisma.friendship.findFirst.mockResolvedValue({
      status: 'BLOCKED',
      requesterId: 'owner',
    });
    await expect(service.resolve(link.token, 'viewer')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
