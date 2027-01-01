import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { FriendsService } from '../friends/friends.service';
import {
  afterClear,
  notExpired,
  visibleTo,
} from '../messages/messages.service';
import { verifyLockCode } from './chat-lock';
import { validateBubble, validateWallpaper } from '../common/chat-theme';

const USER_SELECT = {
  id: true,
  nickname: true,
  image: true,
  avatarColor: true,
  lastSeenAt: true,
} as const;

/** Nombre maximum de discussions épinglées (3 sur WhatsApp). */
const MAX_PINNED = 5;
/** Sourdine « toujours » : une date assez lointaine pour ne jamais arriver. */
export const MUTED_FOREVER = new Date('9999-12-31T00:00:00.000Z');

/** Réglages personnels renvoyés aux clients. */
const SETTINGS_SELECT = {
  pinnedAt: true,
  mutedUntil: true,
  archivedAt: true,
  favoriteAt: true,
  lockedAt: true,
  clearedAt: true,
  themeWallpaper: true,
  themeBubble: true,
} as const;

/** Nombre maximum de messages dans un export de discussion. */
const EXPORT_LIMIT = 20_000;

/**
 * Date lisible à l'heure du lecteur : `tzOffset` est la valeur de
 * `Date.getTimezoneOffset()` de son appareil (en minutes, -60 pour Paris l'hiver).
 */
export function exportDate(d: Date, tzOffset = 0) {
  const local = new Date(d.getTime() - tzOffset * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(local.getUTCDate())}/${pad(local.getUTCMonth() + 1)}/${local.getUTCFullYear()} ${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`;
}

const PARTICIPANTS_INCLUDE = {
  include: {
    user: { select: USER_SELECT },
  },
} as const;

/** Image de groupe : upload interne ou URL http(s), comme pour les avatars. */
function validateGroupImage(url: unknown): string | null {
  if (url === null || url === '') return null;
  const trimmed = typeof url === 'string' ? url.trim() : '';
  if (
    trimmed.length <= 2048 &&
    (/^\/uploads\/[\w.-]+$/.test(trimmed) || /^https?:\/\//i.test(trimmed))
  ) {
    return trimmed;
  }
  throw new BadRequestException('URL image invalide');
}

@Injectable()
export class ConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly friendsService: FriendsService,
  ) {}

  /**
   * Conversations de l'utilisateur, la plus récemment active en premier (façon
   * WhatsApp). Tri et pagination faits en base grâce à `lastMessageAt`.
   */
  async getUserConversations(
    userId: string,
    opts: { limit?: number; before?: Date } = {},
  ) {
    const limit = Math.min(Math.max(opts.limit ?? 100, 1), 200);
    const convs = await this.prisma.conversation.findMany({
      where: {
        participants: { some: { userId } },
        ...(opts.before ? { lastMessageAt: { lt: opts.before } } : {}),
      },
      orderBy: [{ lastMessageAt: 'desc' }, { id: 'desc' }],
      take: limit,
      include: {
        participants: PARTICIPANTS_INCLUDE,
        messages: {
          where: { ...visibleTo(userId), AND: [notExpired()] },
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { sender: { select: USER_SELECT } },
        },
        // Réglages personnels : seulement ceux de l'utilisateur
        settings: {
          where: { userId },
          select: SETTINGS_SELECT,
        },
      },
    });
    return convs.map(({ settings, ...conv }) => {
      const mine = settings[0] ?? null;
      const cleared = mine?.clearedAt;
      return {
        ...conv,
        // Discussion effacée : l'aperçu ne montre plus les anciens messages
        messages: cleared
          ? conv.messages.filter((m) => m.createdAt > cleared)
          : conv.messages,
        mySettings: mine,
      };
    });
  }

  /** Réglages personnels de `userId` pour une discussion (null si aucun). */
  getMySettings(conversationId: string, userId: string) {
    return this.prisma.conversationSetting.findUnique({
      where: { userId_conversationId: { userId, conversationId } },
      select: SETTINGS_SELECT,
    });
  }

  /** Épingler, mettre en sourdine ou archiver une discussion (pour soi seul). */
  async updateSettings(
    conversationId: string,
    userId: string,
    dto: {
      pinned?: boolean;
      mute?: 'off' | '8h' | '1w' | 'always';
      archived?: boolean;
      favorite?: boolean;
      locked?: boolean;
      lockCode?: string;
      themeWallpaper?: string | null;
      themeBubble?: string | null;
    },
  ) {
    const member = await this.prisma.conversationParticipant.count({
      where: { conversationId, userId },
    });
    if (!member) throw new ForbiddenException('Not a participant');
    const data: {
      pinnedAt?: Date | null;
      mutedUntil?: Date | null;
      archivedAt?: Date | null;
      favoriteAt?: Date | null;
      lockedAt?: Date | null;
      themeWallpaper?: string | null;
      themeBubble?: string | null;
    } = {};
    if (dto.pinned !== undefined) {
      if (dto.pinned) {
        const pinned = await this.prisma.conversationSetting.count({
          where: { userId, pinnedAt: { not: null }, NOT: { conversationId } },
        });
        if (pinned >= MAX_PINNED)
          throw new BadRequestException(
            `Tu peux épingler ${MAX_PINNED} discussions au maximum`,
          );
      }
      data.pinnedAt = dto.pinned ? new Date() : null;
    }
    if (dto.mute !== undefined) {
      const hours = { '8h': 8, '1w': 24 * 7 }[dto.mute as '8h' | '1w'];
      data.mutedUntil =
        dto.mute === 'off'
          ? null
          : dto.mute === 'always'
            ? MUTED_FOREVER
            : new Date(Date.now() + hours * 3600 * 1000);
    }
    if (dto.archived !== undefined) {
      data.archivedAt = dto.archived ? new Date() : null;
      // Une discussion archivée n'a pas sa place en haut de la liste
      if (dto.archived) data.pinnedAt = null;
    }
    // Thème de la discussion : null = revenir au thème par défaut
    if (dto.themeWallpaper !== undefined)
      data.themeWallpaper = validateWallpaper(dto.themeWallpaper);
    if (dto.themeBubble !== undefined)
      data.themeBubble = validateBubble(dto.themeBubble);
    if (dto.favorite !== undefined)
      data.favoriteAt = dto.favorite ? new Date() : null;
    if (dto.locked !== undefined) {
      const lock = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { chatLockHash: true },
      });
      if (!lock?.chatLockHash)
        throw new BadRequestException(
          'Choisis d’abord un code secret pour verrouiller tes discussions',
        );
      // Déverrouiller pour de bon demande le code : un téléphone prêté ne suffit pas
      if (!dto.locked && !verifyLockCode(dto.lockCode, lock.chatLockHash))
        throw new ForbiddenException('Code secret incorrect');
      data.lockedAt = dto.locked ? new Date() : null;
    }
    return this.prisma.conversationSetting.upsert({
      where: { userId_conversationId: { userId, conversationId } },
      create: { userId, conversationId, ...data },
      update: data,
      select: SETTINGS_SELECT,
    });
  }

  /** Efface la discussion pour soi : les messages déjà reçus ne s'affichent plus. */
  async clearForMe(conversationId: string, userId: string) {
    if (!(await this.isUserInConversation(userId, conversationId)))
      throw new ForbiddenException('Not a participant');
    const clearedAt = new Date();
    return this.prisma.conversationSetting.upsert({
      where: { userId_conversationId: { userId, conversationId } },
      create: { userId, conversationId, clearedAt },
      update: { clearedAt },
      select: SETTINGS_SELECT,
    });
  }

  /** Groupes où se trouvent à la fois `userId` et `otherUserId`. */
  async getCommonGroups(userId: string, otherUserId: string) {
    if (userId === otherUserId) return [];
    return this.prisma.conversation.findMany({
      where: {
        type: 'GROUP',
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: otherUserId } } },
        ],
      },
      orderBy: [{ lastMessageAt: 'desc' }],
      take: 50,
      select: {
        id: true,
        name: true,
        image: true,
        participants: {
          select: { role: true, user: { select: USER_SELECT } },
        },
      },
    });
  }

  /**
   * Export texte d'une discussion, au format des messageries mobiles :
   * « [jj/mm/aaaa hh:mm] Nom : message ». Les messages effacés pour soi, les
   * chuchotements destinés à d'autres et les messages expirés n'y sont pas.
   */
  async exportConversation(
    conversationId: string,
    userId: string,
    tzOffset = 0,
  ) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: {
        type: true,
        name: true,
        participants: { select: { user: { select: USER_SELECT } } },
      },
    });
    if (!conv || !conv.participants.some((p) => p.user.id === userId))
      throw new ForbiddenException('Not a participant');
    const mine = await this.getMySettings(conversationId, userId);
    const messages = await this.prisma.message.findMany({
      where: {
        conversationId,
        ...visibleTo(userId),
        AND: [notExpired(), afterClear(mine?.clearedAt)],
      },
      orderBy: { createdAt: 'asc' },
      take: EXPORT_LIMIT,
      select: {
        createdAt: true,
        content: true,
        type: true,
        fileName: true,
        fileUrl: true,
        deletedAt: true,
        metadata: true,
        sender: { select: { id: true, nickname: true } },
      },
    });
    const other = conv.participants.find((p) => p.user.id !== userId)?.user;
    const title =
      conv.type === 'DM'
        ? `Discussion Saturn avec ${other?.nickname || 'un contact'}`
        : `Discussion Saturn « ${conv.name || 'Groupe'} »`;
    const lines = [
      title,
      `Exportée le ${exportDate(new Date(), tzOffset)} · ${messages.length} message${messages.length > 1 ? 's' : ''}`,
      '',
    ];
    for (const m of messages) {
      const who = m.sender.nickname || 'Utilisateur';
      const at = `[${exportDate(m.createdAt, tzOffset)}]`;
      if (m.type === 'SYSTEM') {
        lines.push(`${at} ${who} ${m.content}`);
        continue;
      }
      let body: string;
      if (m.deletedAt) body = 'Ce message a été supprimé';
      else if (m.type === 'POLL') {
        const poll = (m.metadata as { poll?: { question?: string } } | null)
          ?.poll;
        body = `Sondage : ${poll?.question ?? m.content}`;
      } else {
        body = m.content;
        if (m.fileUrl)
          body = `${body ? body + ' ' : ''}<pièce jointe : ${m.fileName || 'fichier'}>`;
      }
      lines.push(`${at} ${who} : ${body}`);
    }
    const slug = (
      conv.type === 'DM' ? other?.nickname || 'contact' : conv.name || 'groupe'
    )
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);
    return {
      fileName: `saturn-${slug || 'discussion'}.txt`,
      text: lines.join('\n') + '\n',
    };
  }

  /** Active (durée en secondes) ou coupe (0) les messages éphémères. */
  async setDisappearing(
    conversationId: string,
    userId: string,
    seconds: number,
  ) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: {
        type: true,
        disappearingSeconds: true,
        participants: { where: { userId }, select: { role: true } },
      },
    });
    if (!conv || !conv.participants.length)
      throw new ForbiddenException('Not a participant');
    if (conv.type === 'CHANNEL')
      throw new BadRequestException('Pas de messages éphémères dans un salon');
    const next = seconds > 0 ? seconds : null;
    if ((conv.disappearingSeconds ?? null) === next)
      return { changed: false, seconds: next };
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { disappearingSeconds: next },
    });
    return { changed: true, seconds: next };
  }

  async getConversationById(conversationId: string, userId: string) {
    const mine = await this.getMySettings(conversationId, userId);
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        participants: PARTICIPANTS_INCLUDE,
        // Les 100 derniers messages avec fichier (médias et fichiers des panneaux d'infos)
        messages: {
          orderBy: { createdAt: 'desc' },
          include: { sender: { select: USER_SELECT } },
          where: {
            fileUrl: { not: null },
            ...visibleTo(userId),
            ...afterClear(mine?.clearedAt),
          },
          take: 100,
        },
      },
    });
    if (!conv) throw new NotFoundException('Conversation not found');
    const isMember = conv.participants.some((p) => p.userId === userId);
    if (!isMember) throw new ForbiddenException('Not a participant');
    // Renvoyés du plus ancien au plus récent, comme avant
    conv.messages.reverse();
    return { ...conv, mySettings: mine };
  }

  /** Ne garde que les utilisateurs réellement amis avec `userId` (anti-spam). */
  private async filterToFriends(
    userId: string,
    candidateIds: string[],
  ): Promise<string[]> {
    const unique = Array.from(new Set(candidateIds)).filter(
      (id) => id && id !== userId,
    );
    if (!unique.length) return [];
    const friendships = await this.prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [
          { requesterId: userId, addresseeId: { in: unique } },
          { addresseeId: userId, requesterId: { in: unique } },
        ],
      },
      select: { requesterId: true, addresseeId: true },
    });
    const friendIds = new Set(
      friendships.map((f) =>
        f.requesterId === userId ? f.addresseeId : f.requesterId,
      ),
    );
    return unique.filter((id) => friendIds.has(id));
  }

  async createGroupConversation(
    creatorId: string,
    name: string,
    memberIds: string[],
  ) {
    if (typeof name !== 'string' || !name.trim())
      throw new BadRequestException('Nom du groupe requis');
    if (name.trim().length > 100)
      throw new BadRequestException(
        'Nom du groupe trop long (100 caractères max)',
      );
    if (!Array.isArray(memberIds))
      throw new BadRequestException('memberIds doit être une liste');
    const friendMembers = await this.filterToFriends(creatorId, memberIds);
    if (!friendMembers.length)
      throw new BadRequestException('Ajoute au moins un ami au groupe');
    const uniqueUserIds = [creatorId, ...friendMembers];
    return this.prisma.conversation.create({
      data: {
        type: 'GROUP',
        name: name.trim(),
        creatorId,
        participants: {
          create: uniqueUserIds.map((userId) => ({
            userId,
            role: userId === creatorId ? 'ADMIN' : 'MEMBER',
          })),
        },
      },
      include: { participants: PARTICIPANTS_INCLUDE },
    });
  }

  async updateGroup(
    conversationId: string,
    userId: string,
    data: { name?: string; description?: string | null; image?: string | null },
  ) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { type: true },
    });
    if (conv?.type !== 'GROUP')
      throw new ForbiddenException('Seul un groupe peut être modifié');
    await this.ensureAdmin(conversationId, userId);
    // Liste blanche : type, communityId, inviteToken, creatorId… ne sont pas modifiables
    const update: {
      name?: string;
      description?: string | null;
      image?: string | null;
    } = {};
    if (data.name !== undefined) {
      const name = typeof data.name === 'string' ? data.name.trim() : '';
      if (!name || name.length > 100)
        throw new BadRequestException(
          'Nom du groupe invalide (1 à 100 caractères)',
        );
      update.name = name;
    }
    if (data.description !== undefined) {
      if (data.description !== null && typeof data.description !== 'string') {
        throw new BadRequestException('Description invalide');
      }
      update.description = data.description?.trim().slice(0, 500) || null;
    }
    if (data.image !== undefined) update.image = validateGroupImage(data.image);
    return this.prisma.conversation.update({
      where: { id: conversationId },
      data: update,
      include: { participants: PARTICIPANTS_INCLUDE },
    });
  }

  async addMembers(
    conversationId: string,
    userId: string,
    memberIds: string[],
  ) {
    await this.ensureAdmin(conversationId, userId);
    const friendMembers = await this.filterToFriends(userId, memberIds);
    const existing = await this.prisma.conversationParticipant.findMany({
      where: { conversationId },
      select: { userId: true },
    });
    const existingIds = new Set(existing.map((p) => p.userId));
    const toAdd = friendMembers.filter((id) => !existingIds.has(id));
    if (toAdd.length > 0) {
      await this.prisma.conversationParticipant.createMany({
        data: toAdd.map((memberId) => ({
          userId: memberId,
          conversationId,
          role: 'MEMBER',
        })),
        skipDuplicates: true,
      });
    }
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { participants: PARTICIPANTS_INCLUDE },
    });
    // `addedIds` : seuls les membres réellement ajoutés (pas ceux déjà présents)
    return { conversation, addedIds: toAdd };
  }

  async setMemberRole(
    conversationId: string,
    requesterId: string,
    targetUserId: string,
    role: 'ADMIN' | 'MEMBER',
  ) {
    if (role !== 'ADMIN' && role !== 'MEMBER') {
      throw new BadRequestException('Rôle invalide');
    }
    await this.ensureAdmin(conversationId, requesterId);
    await this.ensureCanManage(conversationId, requesterId, targetUserId);
    return this.prisma.conversationParticipant.updateMany({
      where: { conversationId, userId: targetUserId },
      data: { role },
    });
  }

  async removeMember(
    conversationId: string,
    requesterId: string,
    targetUserId: string,
  ) {
    await this.ensureAdmin(conversationId, requesterId);
    await this.ensureCanManage(conversationId, requesterId, targetUserId);
    return this.prisma.conversationParticipant.deleteMany({
      where: { conversationId, userId: targetUserId },
    });
  }

  /**
   * Le créateur du groupe en est le propriétaire : personne ne peut le retirer
   * ni le rétrograder, et seul lui peut retirer ou rétrograder un autre admin.
   * S'il a quitté le groupe, les admins restants se gèrent entre eux.
   */
  private async ensureCanManage(
    conversationId: string,
    requesterId: string,
    targetUserId: string,
  ) {
    if (requesterId === targetUserId) {
      throw new BadRequestException(
        'Utilisez « Quitter le groupe » pour vous retirer',
      );
    }
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: {
        type: true,
        creatorId: true,
        participants: {
          where: { userId: { in: [targetUserId, requesterId] } },
          select: { userId: true, role: true },
        },
      },
    });
    if (conv?.type !== 'GROUP') {
      throw new ForbiddenException('Action réservée aux groupes');
    }
    const target = conv.participants.find((p) => p.userId === targetUserId);
    if (!target)
      throw new NotFoundException("Ce membre n'est pas dans le groupe");
    if (targetUserId === conv.creatorId) {
      throw new ForbiddenException(
        'Le créateur du groupe ne peut pas être modifié',
      );
    }
    const creatorPresent =
      !!conv.creatorId &&
      (await this.prisma.conversationParticipant.count({
        where: { conversationId, userId: conv.creatorId },
      })) > 0;
    if (
      target.role === 'ADMIN' &&
      creatorPresent &&
      requesterId !== conv.creatorId
    ) {
      throw new ForbiddenException(
        'Seul le créateur du groupe peut gérer les autres administrateurs',
      );
    }
  }

  /** Lève une erreur si les deux utilisateurs ne sont pas amis. */
  ensureFriends(userId: string, otherUserId: string) {
    return this.friendsService.ensureAreFriends(userId, otherUserId);
  }

  async isUserInConversation(
    userId: string,
    conversationId: string,
  ): Promise<boolean> {
    const count = await this.prisma.conversationParticipant.count({
      where: { userId, conversationId },
    });
    return count > 0;
  }

  async getOrCreateDmConversation(currentUserId: string, otherUserId: string) {
    await this.friendsService.ensureAreFriends(currentUserId, otherUserId);

    const existing = await this.prisma.conversation.findFirst({
      where: {
        type: 'DM',
        participants: { some: { userId: currentUserId } },
        AND: { participants: { some: { userId: otherUserId } } },
      },
      include: { participants: PARTICIPANTS_INCLUDE },
    });

    if (existing) return existing;

    return this.prisma.conversation.create({
      data: {
        type: 'DM',
        participants: {
          create: [{ userId: currentUserId }, { userId: otherUserId }],
        },
      },
      include: { participants: PARTICIPANTS_INCLUDE },
    });
  }

  async generateInviteLink(conversationId: string, userId: string) {
    await this.ensureAdmin(conversationId, userId);
    const token = randomBytes(16).toString('hex');
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { inviteToken: token },
    });
    return { token };
  }

  async joinByInvite(token: string, userId: string) {
    const conv = await this.prisma.conversation.findUnique({
      where: { inviteToken: token },
    });
    if (!conv || conv.type !== 'GROUP')
      throw new NotFoundException('Lien invalide ou expiré');
    const already = await this.prisma.conversationParticipant.count({
      where: { conversationId: conv.id, userId },
    });
    if (!already) {
      await this.prisma.conversationParticipant.createMany({
        data: [{ conversationId: conv.id, userId, role: 'MEMBER' }],
        skipDuplicates: true,
      });
    }
    return conv;
  }

  async leaveGroup(conversationId: string, userId: string) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { type: true },
    });
    if (conv?.type !== 'GROUP')
      throw new ForbiddenException('Seul un groupe peut être quitté');
    const participant = await this.prisma.conversationParticipant.findFirst({
      where: { conversationId, userId },
    });
    if (!participant) throw new NotFoundException('Not a participant');
    await this.prisma.conversationParticipant.delete({
      where: { id: participant.id },
    });
    // If no admins remain, promote oldest member
    const remaining = await this.prisma.conversationParticipant.findMany({
      where: { conversationId },
      orderBy: { id: 'asc' },
    });
    if (remaining.length > 0) {
      const hasAdmin = remaining.some((p) => p.role === 'ADMIN');
      if (!hasAdmin) {
        await this.prisma.conversationParticipant.update({
          where: { id: remaining[0].id },
          data: { role: 'ADMIN' },
        });
      }
    }
    return { ok: true };
  }

  async deleteGroup(conversationId: string, userId: string) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { type: true },
    });
    if (conv?.type !== 'GROUP')
      throw new ForbiddenException('Seul un groupe peut être supprimé');
    await this.ensureAdmin(conversationId, userId);
    const group = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { creatorId: true },
    });
    if (group?.creatorId && group.creatorId !== userId) {
      const creatorPresent = await this.prisma.conversationParticipant.count({
        where: { conversationId, userId: group.creatorId },
      });
      if (creatorPresent)
        throw new ForbiddenException(
          'Seul le créateur peut supprimer le groupe',
        );
    }
    // Messages, participants, épinglés et reçus suivent par cascade (migration
    // 20261023100000) ; les réponses venues d'ailleurs perdent leur lien (SetNull).
    await this.prisma.conversation.delete({ where: { id: conversationId } });
    return { ok: true };
  }

  private async ensureAdmin(conversationId: string, userId: string) {
    const participant = await this.prisma.conversationParticipant.findFirst({
      where: { conversationId, userId },
    });
    if (!participant) throw new ForbiddenException('Not a participant');
    if (participant.role !== 'ADMIN')
      throw new ForbiddenException('Admin required');
  }
}
