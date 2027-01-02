import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConversationsService } from '../conversations/conversations.service';
import { MessagesService } from '../messages/messages.service';
import { ChatGateway } from '../chat/chat.gateway';
import { randomBytes } from 'crypto';
import {
  InvitationsService,
  type PermissionAction,
} from './invitations.service';

type Role = 'OWNER' | 'ADMIN' | 'MODERATOR' | 'MEMBER';
/** Règles métier des communautés : salons, catégories, rôles, exclusions et transfert de propriété. */
const RANK: Record<Role, number> = {
  OWNER: 3,
  ADMIN: 2,
  MODERATOR: 1,
  MEMBER: 0,
};

const ROLE_NAMES: Record<Role, string> = {
  OWNER: 'propriétaire',
  ADMIN: 'admin',
  MODERATOR: 'modérateur',
  MEMBER: 'membre',
};

const MEMBER_SELECT = {
  id: true,
  role: true,
  joinedAt: true,
  mutedUntil: true,
  user: {
    select: {
      id: true,
      nickname: true,
      image: true,
      avatarColor: true,
    },
  },
} as const;

function requireName(value: unknown, message: string, max: number): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new BadRequestException(message);
  if (text.length > max)
    throw new BadRequestException(`${max} caractères maximum`);
  return text;
}

function optionalText(value: unknown, max: number): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string')
    throw new BadRequestException('Texte invalide');
  return value.trim().slice(0, max) || null;
}

/** Image : upload interne ou URL http(s). */
function validateImage(url: unknown): string | null {
  if (url === null || url === undefined || url === '') return null;
  const text = typeof url === 'string' ? url.trim() : '';
  if (
    text.length <= 2048 &&
    (/^\/uploads\/[\w.-]+$/.test(text) || /^https?:\/\//i.test(text))
  ) {
    return text;
  }
  throw new BadRequestException('URL image invalide');
}

@Injectable()
export class CommunitiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversationsService: ConversationsService,
    private readonly messagesService: MessagesService,
    private readonly chatGateway: ChatGateway,
    private readonly invitations: InvitationsService,
  ) {}

  /** Rôle minimal configurable par la communauté (voir Réglages > Rôles). */
  private requirePermission(
    communityId: string,
    userId: string,
    action: PermissionAction,
  ) {
    return this.invitations.requirePermission(communityId, userId, action);
  }

  private async getMembership(communityId: string, userId: string) {
    const m = await this.prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId, userId } },
    });
    if (!m)
      throw new ForbiddenException(
        'Vous ne faites pas partie de cette communauté',
      );
    return m;
  }

  private async ensureCategoryInCommunity(
    communityId: string,
    categoryId: string,
  ) {
    const category = await this.prisma.channelCategory.findUnique({
      where: { id: categoryId },
      select: { communityId: true },
    });
    if (!category || category.communityId !== communityId) {
      throw new NotFoundException('Catégorie introuvable');
    }
  }

  private async requireRole(communityId: string, userId: string, min: Role) {
    const m = await this.getMembership(communityId, userId);
    if (RANK[m.role] < RANK[min]) {
      throw new ForbiddenException('Permissions insuffisantes');
    }
    return m;
  }

  // ── Communautés ──────────────────────────────────────────────────────────

  async getMyCommunities(userId: string) {
    const memberships = await this.prisma.communityMember.findMany({
      where: { userId },
      include: {
        community: {
          include: { _count: { select: { members: true } } },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
    return memberships.map((m) => ({
      ...m.community,
      myRole: m.role,
      memberCount: m.community._count.members,
    }));
  }

  async createCommunity(
    userId: string,
    name: string,
    description?: string,
    image?: string,
  ) {
    const cleanName = requireName(name, 'Nom requis', 100);

    const community = await this.prisma.community.create({
      data: {
        name: cleanName,
        description: optionalText(description, 1000),
        image: validateImage(image),
        ownerId: userId,
        members: { create: { userId, role: 'OWNER' } },
      },
    });

    // Catégorie + salons par défaut
    const category = await this.prisma.channelCategory.create({
      data: { communityId: community.id, name: 'Salons textuels', position: 0 },
    });
    const voiceCategory = await this.prisma.channelCategory.create({
      data: { communityId: community.id, name: 'Salons vocaux', position: 1 },
    });

    const conv = await this.prisma.conversation.create({
      data: { type: 'CHANNEL', name: 'général', communityId: community.id },
    });
    await this.prisma.channel.create({
      data: {
        communityId: community.id,
        categoryId: category.id,
        name: 'général',
        type: 'TEXT',
        position: 0,
        conversationId: conv.id,
      },
    });
    await this.prisma.channel.create({
      data: {
        communityId: community.id,
        categoryId: voiceCategory.id,
        name: 'Général',
        type: 'VOICE',
        position: 0,
      },
    });

    return this.getCommunityDetail(community.id, userId);
  }

  async getCommunityDetail(communityId: string, userId: string) {
    await this.getMembership(communityId, userId);
    const community = await this.prisma.community.findUnique({
      where: { id: communityId },
      include: {
        categories: {
          orderBy: { position: 'asc' },
          include: { channels: { orderBy: { position: 'asc' } } },
        },
        channels: {
          where: { categoryId: null },
          orderBy: { position: 'asc' },
        },
        members: { select: MEMBER_SELECT, orderBy: { joinedAt: 'asc' } },
      },
    });
    if (!community) throw new NotFoundException('Communauté introuvable');
    const me = community.members.find((m) => m.user.id === userId);
    const myRole = me?.role ?? 'MEMBER';
    const { permissions, ...rest } = community;
    const myPermissions = this.invitations.can(myRole, permissions);
    // Compteurs de la vue d'ensemble pour l'équipe (demandes, signalements)
    const [pendingRequests, openReports] = await Promise.all([
      myPermissions.approveRequests
        ? this.prisma.communityJoinRequest.count({
            where: { communityId, status: 'PENDING' },
          })
        : 0,
      myPermissions.reviewReports
        ? this.prisma.report.count({ where: { communityId, status: 'OPEN' } })
        : 0,
    ]);
    const now = new Date();
    return {
      ...rest,
      // La date de sourdine ne concerne que l'équipe et l'intéressé
      members: community.members.map((m) => ({
        ...m,
        mutedUntil:
          m.mutedUntil &&
          m.mutedUntil > now &&
          (myPermissions.mute || m.user.id === userId)
            ? m.mutedUntil
            : null,
      })),
      myRole,
      myPermissions,
      pendingRequests,
      openReports,
    };
  }

  /** Fiche d'un membre : rôle, arrivée, parrain (qui l'a fait entrer). */
  async getMemberProfile(
    communityId: string,
    userId: string,
    targetUserId: string,
  ) {
    const me = await this.getMembership(communityId, userId);
    const member = await this.prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId, userId: targetUserId } },
      select: {
        ...MEMBER_SELECT,
        user: {
          select: {
            id: true,
            nickname: true,
            firstName: true,
            lastName: true,
            image: true,
            avatarColor: true,
            bio: true,
            createdAt: true,
          },
        },
      },
    });
    if (!member) throw new NotFoundException('Membre introuvable');
    const join = await this.prisma.communityJoinLog.findFirst({
      where: { communityId, userId: targetUserId },
      orderBy: { joinedAt: 'desc' },
      select: {
        viaInviterId: true,
        viaLink: { select: { label: true, creatorId: true } },
      },
    });
    const inviterId = join?.viaInviterId ?? join?.viaLink?.creatorId ?? null;
    const invitedBy = inviterId
      ? await this.prisma.user.findUnique({
          where: { id: inviterId },
          select: { id: true, nickname: true, image: true, avatarColor: true },
        })
      : null;
    const community = await this.prisma.community.findUnique({
      where: { id: communityId },
      select: { permissions: true },
    });
    const can = this.invitations.can(me.role, community?.permissions);
    const now = new Date();
    return {
      ...member,
      mutedUntil:
        member.mutedUntil &&
        member.mutedUntil > now &&
        (can.mute || targetUserId === userId)
          ? member.mutedUntil
          : null,
      invitedBy,
      viaLinkLabel: join?.viaLink?.label ?? null,
    };
  }

  async updateCommunity(
    communityId: string,
    userId: string,
    data: {
      name?: string;
      description?: string;
      image?: string;
      rules?: string | null;
    },
  ) {
    await this.requireRole(communityId, userId, 'ADMIN');
    await this.prisma.community.update({
      where: { id: communityId },
      data: {
        ...(data.name !== undefined
          ? { name: requireName(data.name, 'Nom requis', 100) }
          : {}),
        ...(data.description !== undefined
          ? { description: optionalText(data.description, 1000) }
          : {}),
        ...(data.image !== undefined
          ? { image: validateImage(data.image) }
          : {}),
        ...(data.rules !== undefined
          ? { rules: optionalText(data.rules, 3000) }
          : {}),
      },
    });
    await this.invitations.audit(communityId, userId, 'community_updated', {
      metadata: { fields: Object.keys(data) },
    });
    return this.getCommunityDetail(communityId, userId);
  }

  async deleteCommunity(communityId: string, userId: string) {
    const m = await this.getMembership(communityId, userId);
    if (m.role !== 'OWNER')
      throw new ForbiddenException(
        'Seul le propriétaire peut supprimer la communauté',
      );
    // Supprimer les conversations des salons (cascade gère le reste)
    const channels = await this.prisma.channel.findMany({
      where: { communityId, conversationId: { not: null } },
    });
    const convIds = channels.map((c) => c.conversationId!).filter(Boolean);
    if (convIds.length) {
      await this.prisma.message.deleteMany({
        where: { conversationId: { in: convIds } },
      });
    }
    await this.prisma.community.delete({ where: { id: communityId } });
    for (const convId of convIds)
      this.chatGateway.closeConversationRoom(convId);
    this.chatGateway.closeConversationRoom(`community:${communityId}`);
    if (convIds.length) {
      await this.prisma.conversation.deleteMany({
        where: { id: { in: convIds } },
      });
    }
    return { ok: true };
  }

  // ── Catégories ─────────────────────────────────────────────────────────────

  async createCategory(communityId: string, userId: string, name: string) {
    await this.requirePermission(communityId, userId, 'manageChannels');
    const count = await this.prisma.channelCategory.count({
      where: { communityId },
    });
    await this.prisma.channelCategory.create({
      data: {
        communityId,
        name: optionalText(name, 100) || 'Nouvelle catégorie',
        position: count,
      },
    });
    return this.getCommunityDetail(communityId, userId);
  }

  async deleteCategory(
    communityId: string,
    userId: string,
    categoryId: string,
  ) {
    await this.requirePermission(communityId, userId, 'manageChannels');
    // La catégorie doit appartenir à cette communauté (sinon IDOR inter-communautés)
    await this.ensureCategoryInCommunity(communityId, categoryId);
    await this.prisma.channel.updateMany({
      where: { categoryId, communityId },
      data: { categoryId: null },
    });
    await this.prisma.channelCategory.delete({ where: { id: categoryId } });
    return this.getCommunityDetail(communityId, userId);
  }

  // ── Salons ───────────────────────────────────────────────────────────────

  async createChannel(
    communityId: string,
    userId: string,
    name: string,
    type: 'TEXT' | 'VOICE',
    categoryId?: string,
    options: { announcement?: boolean; topic?: string } = {},
  ) {
    await this.requirePermission(communityId, userId, 'manageChannels');
    if (type !== 'TEXT' && type !== 'VOICE') {
      throw new BadRequestException('Type de salon invalide');
    }
    if (categoryId)
      await this.ensureCategoryInCommunity(communityId, categoryId);
    name = optionalText(name, 100) || 'nouveau-salon';
    const count = await this.prisma.channel.count({
      where: { communityId, categoryId: categoryId ?? null },
    });
    let conversationId: string | undefined;
    if (type === 'TEXT') {
      const conv = await this.prisma.conversation.create({
        data: { type: 'CHANNEL', name, communityId },
      });
      conversationId = conv.id;
    }
    await this.prisma.channel.create({
      data: {
        communityId,
        categoryId: categoryId ?? null,
        name,
        type,
        position: count,
        conversationId,
        announcement: type === 'TEXT' && !!options.announcement,
        topic: optionalText(options.topic, 200),
      },
    });
    await this.invitations.audit(communityId, userId, 'channel_created', {
      metadata: { name, type },
    });
    return this.getCommunityDetail(communityId, userId);
  }

  async renameChannel(
    communityId: string,
    userId: string,
    channelId: string,
    name: string,
  ) {
    return this.updateChannel(communityId, userId, channelId, { name });
  }

  /** Nom, sujet, mode annonces et catégorie d'un salon. */
  async updateChannel(
    communityId: string,
    userId: string,
    channelId: string,
    data: {
      name?: string;
      topic?: string | null;
      announcement?: boolean;
      categoryId?: string | null;
    },
  ) {
    await this.requirePermission(communityId, userId, 'manageChannels');
    const name =
      data.name !== undefined
        ? requireName(data.name, 'Nom du salon requis', 100)
        : undefined;
    if (data.categoryId)
      await this.ensureCategoryInCommunity(communityId, data.categoryId);
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
    });
    if (!channel || channel.communityId !== communityId)
      throw new NotFoundException('Salon introuvable');
    await this.prisma.channel.update({
      where: { id: channelId },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(data.topic !== undefined
          ? { topic: optionalText(data.topic, 200) }
          : {}),
        ...(data.announcement !== undefined && channel.type === 'TEXT'
          ? { announcement: !!data.announcement }
          : {}),
        ...(data.categoryId !== undefined
          ? { categoryId: data.categoryId || null }
          : {}),
      },
    });
    if (name !== undefined && channel.conversationId) {
      await this.prisma.conversation.update({
        where: { id: channel.conversationId },
        data: { name },
      });
    }
    return this.getCommunityDetail(communityId, userId);
  }

  async deleteChannel(communityId: string, userId: string, channelId: string) {
    await this.requirePermission(communityId, userId, 'manageChannels');
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
    });
    if (!channel || channel.communityId !== communityId)
      throw new NotFoundException('Salon introuvable');
    await this.prisma.channel.delete({ where: { id: channelId } });
    await this.invitations.audit(communityId, userId, 'channel_deleted', {
      metadata: { name: channel.name },
    });
    if (channel.conversationId) {
      this.chatGateway.closeConversationRoom(channel.conversationId);
      await this.prisma.message.deleteMany({
        where: { conversationId: channel.conversationId },
      });
      await this.prisma.conversation
        .delete({ where: { id: channel.conversationId } })
        .catch(() => {});
    }
    return this.getCommunityDetail(communityId, userId);
  }

  // ── Membres & rôles ──────────────────────────────────────────────────────

  async setMemberRole(
    communityId: string,
    userId: string,
    targetUserId: string,
    role: Role,
  ) {
    const me = await this.requirePermission(communityId, userId, 'promote');
    if (!['ADMIN', 'MODERATOR', 'MEMBER', 'OWNER'].includes(role)) {
      throw new BadRequestException('Rôle invalide');
    }
    if (role === 'OWNER')
      throw new BadRequestException(
        "Impossible d'attribuer le rôle propriétaire",
      );
    const target = await this.getMembership(communityId, targetUserId);
    if (target.role === 'OWNER')
      throw new ForbiddenException('Impossible de modifier le propriétaire');
    if (RANK[target.role as Role] >= RANK[me.role])
      throw new ForbiddenException(
        'Vous ne pouvez pas modifier un membre de rang égal ou supérieur',
      );
    await this.prisma.communityMember.update({
      where: { communityId_userId: { communityId, userId: targetUserId } },
      data: { role },
    });
    await this.invitations.audit(communityId, userId, 'role_changed', {
      targetUserId,
      metadata: { from: target.role, to: role },
    });
    void this.chatGateway.notify([targetUserId], {
      type: 'community_role',
      title: 'Nouveau rôle',
      body: `Ton rôle a changé : ${ROLE_NAMES[role]}`,
      href: `/communities/${communityId}`,
    });
    return this.getCommunityDetail(communityId, userId);
  }

  /** Rend muet un membre pendant `minutes` (0 = lever la sourdine). */
  async muteMember(
    communityId: string,
    userId: string,
    targetUserId: string,
    minutes: number,
  ) {
    const me = await this.requirePermission(communityId, userId, 'mute');
    const target = await this.getMembership(communityId, targetUserId);
    if (targetUserId === userId)
      throw new BadRequestException('Impossible de se rendre muet soi-même');
    if (RANK[target.role] >= RANK[me.role])
      throw new ForbiddenException('Permissions insuffisantes');
    const mins = Math.max(0, Math.min(Math.floor(minutes || 0), 28 * 24 * 60));
    const mutedUntil = mins ? new Date(Date.now() + mins * 60_000) : null;
    await this.prisma.communityMember.update({
      where: { communityId_userId: { communityId, userId: targetUserId } },
      data: { mutedUntil },
    });
    await this.invitations.audit(
      communityId,
      userId,
      mins ? 'member_muted' : 'member_unmuted',
      { targetUserId, metadata: mins ? { minutes: mins } : undefined },
    );
    return this.getCommunityDetail(communityId, userId);
  }

  /** Le propriétaire cède la communauté à un autre membre (il devient admin). */
  async transferOwnership(
    communityId: string,
    userId: string,
    targetUserId: string,
  ) {
    const me = await this.getMembership(communityId, userId);
    if (me.role !== 'OWNER')
      throw new ForbiddenException(
        'Seul le propriétaire peut transférer la communauté',
      );
    if (targetUserId === userId)
      throw new BadRequestException('Tu es déjà le propriétaire');
    await this.getMembership(communityId, targetUserId);
    await this.prisma.$transaction([
      this.prisma.communityMember.update({
        where: { communityId_userId: { communityId, userId } },
        data: { role: 'ADMIN' },
      }),
      this.prisma.communityMember.update({
        where: { communityId_userId: { communityId, userId: targetUserId } },
        data: { role: 'OWNER', mutedUntil: null },
      }),
      this.prisma.community.update({
        where: { id: communityId },
        data: { ownerId: targetUserId },
      }),
    ]);
    await this.invitations.audit(communityId, userId, 'ownership_transferred', {
      targetUserId,
    });
    return this.getCommunityDetail(communityId, userId);
  }

  async kickMember(communityId: string, userId: string, targetUserId: string) {
    const me = await this.requirePermission(communityId, userId, 'kick');
    const target = await this.getMembership(communityId, targetUserId);
    if (target.role === 'OWNER')
      throw new ForbiddenException("Impossible d'exclure le propriétaire");
    if (RANK[target.role as Role] >= RANK[me.role])
      throw new ForbiddenException('Permissions insuffisantes');
    await this.prisma.communityMember.delete({
      where: { communityId_userId: { communityId, userId: targetUserId } },
    });
    await this.chatGateway.evictFromCommunity(targetUserId, communityId);
    await this.invitations.audit(communityId, userId, 'member_kicked', {
      targetUserId,
    });
    return { ok: true };
  }

  async leaveCommunity(communityId: string, userId: string) {
    const m = await this.getMembership(communityId, userId);
    if (m.role === 'OWNER')
      throw new BadRequestException(
        'Le propriétaire doit transférer ou supprimer la communauté',
      );
    await this.prisma.communityMember.delete({
      where: { communityId_userId: { communityId, userId } },
    });
    await this.chatGateway.evictFromCommunity(userId, communityId);
    return { ok: true };
  }

  // ── Invitations ──────────────────────────────────────────────────────────

  async sendCommunityInviteDm(
    communityId: string,
    actorId: string,
    targetUserId: string,
  ) {
    await this.requirePermission(communityId, actorId, 'invite');

    const community = await this.prisma.community.findUnique({
      where: { id: communityId },
      select: { name: true, image: true },
    });
    if (!community) throw new NotFoundException('Communauté introuvable');

    // Lien à usage unique, valable 7 jours : visible et désactivable dans Gestion > Liens
    const link = await this.prisma.communityInviteLink.create({
      data: {
        communityId,
        creatorId: actorId,
        token: randomBytes(10).toString('hex'),
        code: await this.invitations.freshCode(),
        label: 'Invitation par message',
        maxUses: 1,
        expiresAt: new Date(Date.now() + 7 * 24 * 3600_000),
      },
      select: { token: true },
    });

    const dm = await this.conversationsService.getOrCreateDmConversation(
      actorId,
      targetUserId,
    );
    const msg = await this.messagesService.createCommunityInviteMessage(
      actorId,
      dm.id,
      {
        communityId,
        communityName: community.name,
        communityImage: community.image,
        token: link.token,
      },
    );

    this.chatGateway.server.to(dm.id).emit('new_message', msg);

    // Emit notification to target user
    void this.chatGateway.notify([targetUserId], {
      type: 'community_invite',
      title: `Invitation — ${community.name}`,
      body: `Tu as reçu une invitation à rejoindre ${community.name}`,
      href: `/communities/join/${link.token}`,
      image: community.image,
    });

    return { ok: true };
  }
}
