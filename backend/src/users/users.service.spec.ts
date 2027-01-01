import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { mockPrismaProvider } from '../../test/mock-providers';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService, mockPrismaProvider],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});

describe('UsersService.updateUser', () => {
  const update = jest.fn().mockResolvedValue({});
  const findUnique = jest.fn().mockResolvedValue({ nickname: 'ancien' });
  const findFirst = jest.fn().mockResolvedValue(null);
  const service = new UsersService({
    user: { update, findUnique, findFirst },
  } as unknown as PrismaService);

  beforeEach(() => {
    update.mockClear();
    findFirst.mockReset().mockResolvedValue(null);
  });

  it('refuse un pseudo déjà pris (sans tenir compte de la casse)', async () => {
    findFirst.mockResolvedValue({ id: 'u2' });
    await expect(
      service.updateUser('u1', { nickname: 'Franck' }),
    ).rejects.toThrow('déjà pris');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: { not: 'u1' },
          nickname: { equals: 'Franck', mode: 'insensitive' },
        },
      }),
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('refuse un pseudo avec espace ou « @ »', async () => {
    await expect(
      service.updateUser('u1', { nickname: 'Jean Dupont' }),
    ).rejects.toThrow('pas d’espace');
    await expect(
      service.updateUser('u1', { nickname: 'jean@dupont' }),
    ).rejects.toThrow('pas d’espace');
  });

  it('garde un ancien pseudo inchangé même hors des nouvelles règles', async () => {
    findUnique.mockResolvedValueOnce({ nickname: 'Léa Martin' });
    await service.updateUser('u1', { nickname: 'Léa Martin', bio: 'salut' });
    expect(findFirst).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { bio: 'salut' } }),
    );
  });

  it('ignore les champs hors liste blanche (email, emailVerified, id…)', async () => {
    await service.updateUser('u1', {
      nickname: '  Franck  ',
      email: 'pirate@example.com',
      emailVerified: true,
      id: 'autre',
    } as Parameters<UsersService['updateUser']>[1]);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { nickname: 'Franck' } }),
    );
  });

  it("refuse un lien social qui n'est pas en http(s)", async () => {
    await expect(
      service.updateUser('u1', {
        socialLinks: { github: 'javascript:alert(1)' },
      }),
    ).rejects.toThrow();
    expect(update).not.toHaveBeenCalled();
  });
});
