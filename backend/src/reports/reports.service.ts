import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesService } from '../messages/messages.service';
import { ChatGateway } from '../chat/chat.gateway';
import { InvitationsService } from '../communities/invitations.service';
import type { CreateReportDto, ResolveReportDto } from './dto';

const USER_BRIEF = {
  id: true,
  nickname: true,
  image: true,
  avatarColor: true,
} as const;

/** Signalements qu'une même personne peut déposer en 24 h (anti-abus). */
const DAILY_LIMIT = 20;

const REASON_LABELS: Record<string, string> = {
  SPAM: 'Spam',
  HARASSMENT: 'Harcèlement',
  HATE: 'Propos haineux',
  VIOLENCE: 'Violence ou menaces',
  SEXUAL: 'Contenu sexuel',
  SCAM: 'Arnaque',
  IMPERSONATION: "Usurpation d'identité",
  OTHER: 'Autre',
};

/** E-mails des modérateurs de la plateforme (variable PLATFORM_ADMIN_EMAILS). */
export function platformAdminEmails(
  env = process.env.PLATFORM_ADMIN_EMAILS,
): Set<string> {
  return new Set(
    (env ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

/**
 * File visible par l'équipe d'une communauté : les signalements faits dans son
 * cadre (membre, message d'un salon), mais pas ceux qui visent la communauté
 * elle-même, qui partent à la plateforme.
 */
const COMMUNITY_QUEUE = (communityId: string): Prisma.ReportWhereInput => ({
  communityId,
  targetType: { not: 'COMMUNITY' },
});
const PLATFORM_QUEUE: Prisma.ReportWhereInput = {
  OR: [{ communityId: null }, { targetType: 'COMMUNITY' }],
};

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messages: MessagesService,
    private readonly chatGateway: ChatGateway,
    private readonly invitations: InvitationsService,
  ) {}

  // ── Dépôt ──────────────────────────────────────────────────────────────────

  async create(reporterId: string, dto: CreateReportDto) {
    const since = new Date(Date.now() - 24 * 3600_000);
    const recent = await this.prisma.report.count({
      where: { reporterId, createdAt: { gte: since } },
    });
    if (recent >= DAILY_LIMIT)
      throw new BadRequestException(
        'Trop de signalements aujourd’hui, réessaie demain',
      );

    const target = await this.resolveTarget(reporterId, dto);

    // Même personne, même cible, encore ouvert : on ne crée pas de doublon
    const existing = await this.prisma.report.findFirst({
      where: {
        reporterId,
        status: 'OPEN',
        targetType: dto.targetType,
        targetUserId: target.targetUserId ?? null,
        conversationId: target.conversationId ?? null,
        messageId: target.messageId ?? null,
        communityId: target.communityId ?? null,
      },
      select: { id: true },
    });
    if (existing) return { id: existing.id, duplicate: true };

    const report = await this.prisma.report.create({
      data: {
        reporterId,
        targetType: dto.targetType,
        reason: dto.reason,
        details: dto.details?.trim().slice(0, 1000) || null,
        ...target,
      },
      select: { id: true, communityId: true, targetType: true },
    });

    if (report.communityId && report.targetType !== 'COMMUNITY') {
      await this.notifyReviewers(report.communityId, dto.reason);
    }
    return { id: report.id, duplicate: false };
  }

  /** Vérifie l'accès du signaleur à la cible et prépare ce qui est enregistré. */
  private async resolveTarget(
    reporterId: string,
    dto: CreateReportDto,
  ): Promise<{
    targetUserId?: string | null;
    conversationId?: string | null;
    messageId?: string | null;
    communityId?: string | null;
    snapshot?: Prisma.InputJsonValue;
  }> {
    switch (dto.targetType) {
      case 'USER': {
        if (!dto.userId) throw new BadRequestException('Utilisateur requis');
        if (dto.userId === reporterId)
          throw new BadRequestException('Tu ne peux pas te signaler toi-même');
        const user = await this.prisma.user.findUnique({
          where: { id: dto.userId },
          select: { id: true, nickname: true, image: true, bio: true },
        });
        if (!user) throw new NotFoundException('Utilisateur introuvable');
        let communityId: string | null = null;
        if (dto.communityId) {
          // Membre signalé depuis une communauté : l'équipe de celle-ci traite
          await this.requireMember(dto.communityId, reporterId);
          communityId = dto.communityId;
        }
        return {
          targetUserId: user.id,
          communityId,
          snapshot: {
            nickname: user.nickname,
            image: user.image,
            bio: user.bio,
          },
        };
      }
      case 'GROUP': {
        if (!dto.conversationId) throw new BadRequestException('Groupe requis');
        const conv = await this.prisma.conversation.findUnique({
          where: { id: dto.conversationId },
          select: {
            id: true,
            type: true,
            name: true,
            description: true,
            creatorId: true,
            _count: { select: { participants: true } },
          },
        });
        if (!conv || conv.type !== 'GROUP')
          throw new NotFoundException('Groupe introuvable');
        const member = await this.prisma.conversationParticipant.count({
          where: { conversationId: conv.id, userId: reporterId },
        });
        if (!member)
          throw new ForbiddenException('Tu ne fais pas partie de ce groupe');
        return {
          conversationId: conv.id,
          targetUserId: conv.creatorId,
          snapshot: {
            name: conv.name,
            description: conv.description,
            members: conv._count.participants,
          },
        };
      }
      case 'COMMUNITY': {
        if (!dto.communityId)
          throw new BadRequestException('Communauté requise');
        const community = await this.prisma.community.findUnique({
          where: { id: dto.communityId },
          select: {
            id: true,
            name: true,
            description: true,
            ownerId: true,
            _count: { select: { members: true } },
          },
        });
        if (!community) throw new NotFoundException('Communauté introuvable');
        return {
          communityId: community.id,
          targetUserId: community.ownerId,
          snapshot: {
            name: community.name,
            description: community.description,
            members: community._count.members,
          },
        };
      }
      case 'MESSAGE': {
        if (!dto.messageId) throw new BadRequestException('Message requis');
        // Lève une erreur si le message n'est pas visible par le signaleur
        const msg = await this.messages.getVisibleMessage(
          dto.messageId,
          reporterId,
        );
        if (msg.senderId === reporterId)
          throw new BadRequestException(
            'Tu ne peux pas signaler ton propre message',
          );
        const conv = await this.prisma.conversation.findUnique({
          where: { id: msg.conversationId },
          select: { type: true, communityId: true, name: true },
        });
        const sender = msg.senderId
          ? await this.prisma.user.findUnique({
              where: { id: msg.senderId },
              select: { nickname: true },
            })
          : null;
        return {
          messageId: msg.id,
          conversationId: msg.conversationId,
          targetUserId: msg.senderId,
          communityId:
            conv?.type === 'CHANNEL' ? (conv.communityId ?? null) : null,
          snapshot: {
            content: msg.content,
            fileUrl: msg.fileUrl,
            fileName: msg.fileName,
            fileType: msg.fileType,
            sentAt: msg.createdAt.toISOString(),
            sender: sender?.nickname ?? null,
            channel: conv?.type === 'CHANNEL' ? conv.name : null,
          },
        };
      }
      default:
        throw new BadRequestException('Cible invalide');
    }
  }

  private async requireMember(communityId: string, userId: string) {
    const member = await this.prisma.communityMember.count({
      where: { communityId, userId },
    });
    if (!member)
      throw new ForbiddenException(
        'Vous ne faites pas partie de cette communauté',
      );
  }

  /** Prévient l'équipe qui peut traiter les signalements de la communauté. */
  private async notifyReviewers(communityId: string, reason: string) {
    const community = await this.prisma.community.findUnique({
      where: { id: communityId },
      select: { name: true, image: true, permissions: true },
    });
    if (!community) return;
    const staff = await this.prisma.communityMember.findMany({
      where: { communityId, role: { not: 'MEMBER' } },
      select: { userId: true, role: true },
    });
    const reviewers = staff
      .filter(
        (m) =>
          this.invitations.can(m.role, community.permissions).reviewReports,
      )
      .map((m) => m.userId);
    void this.chatGateway.notify(reviewers, {
      type: 'community_report',
      title: `Signalement — ${community.name}`,
      body: `Nouveau signalement : ${REASON_LABELS[reason] ?? reason}`,
      href: `/communities/${communityId}?settings=reports`,
      image: community.image,
    });
  }

  // ── Mes signalements ───────────────────────────────────────────────────────

  async mine(userId: string) {
    const reports = await this.prisma.report.findMany({
      where: { reporterId: userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        targetType: true,
        reason: true,
        status: true,
        createdAt: true,
        resolvedAt: true,
        snapshot: true,
        targetUser: { select: USER_BRIEF },
      },
    });
    return reports;
  }

  // ── File de la communauté ──────────────────────────────────────────────────

  async listForCommunity(
    communityId: string,
    userId: string,
    status: 'OPEN' | 'CLOSED' = 'OPEN',
  ) {
    await this.invitations.requirePermission(
      communityId,
      userId,
      'reviewReports',
    );
    return this.list({
      ...COMMUNITY_QUEUE(communityId),
      status: status === 'OPEN' ? 'OPEN' : { not: 'OPEN' },
    });
  }

  async resolveForCommunity(
    communityId: string,
    userId: string,
    reportId: string,
    dto: ResolveReportDto,
  ) {
    await this.invitations.requirePermission(
      communityId,
      userId,
      'reviewReports',
    );
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
    });
    if (
      !report ||
      report.communityId !== communityId ||
      report.targetType === 'COMMUNITY'
    )
      throw new NotFoundException('Signalement introuvable');
    const updated = await this.resolve(report, userId, dto);
    await this.invitations.audit(
      communityId,
      userId,
      dto.status === 'OPEN'
        ? 'report_reopened'
        : `report_${dto.status.toLowerCase()}`,
      {
        targetUserId: report.targetUserId ?? undefined,
        metadata: {
          reason: report.reason,
          deletedMessage: !!dto.deleteMessage,
        },
      },
    );
    return updated;
  }

  // ── File de la plateforme ──────────────────────────────────────────────────

  async isPlatformAdmin(userId: string) {
    const admins = platformAdminEmails();
    if (!admins.size) return false;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    return !!user && admins.has(user.email.toLowerCase());
  }

  private async requirePlatformAdmin(userId: string) {
    if (!(await this.isPlatformAdmin(userId)))
      throw new ForbiddenException('Réservé à la modération de Saturn');
  }

  async listForPlatform(userId: string, status: 'OPEN' | 'CLOSED' = 'OPEN') {
    await this.requirePlatformAdmin(userId);
    return this.list({
      ...PLATFORM_QUEUE,
      status: status === 'OPEN' ? 'OPEN' : { not: 'OPEN' },
    });
  }

  async resolveForPlatform(
    userId: string,
    reportId: string,
    dto: ResolveReportDto,
  ) {
    await this.requirePlatformAdmin(userId);
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
    });
    if (!report) throw new NotFoundException('Signalement introuvable');
    return this.resolve(report, userId, dto);
  }

  // ── Commun ─────────────────────────────────────────────────────────────────

  private async list(where: Prisma.ReportWhereInput) {
    const reports = await this.prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        reporter: { select: USER_BRIEF },
        targetUser: { select: USER_BRIEF },
        community: { select: { id: true, name: true, image: true } },
      },
    });
    // Combien de signalements ouverts visent la même personne (récidive)
    const targetIds = Array.from(
      new Set(reports.map((r) => r.targetUserId).filter(Boolean)),
    ) as string[];
    const counts = targetIds.length
      ? await this.prisma.report.groupBy({
          by: ['targetUserId'],
          where: { ...where, targetUserId: { in: targetIds } },
          _count: { _all: true },
        })
      : [];
    const byTarget = new Map(
      counts.map((c) => [c.targetUserId, c._count._all]),
    );
    const resolverIds = Array.from(
      new Set(reports.map((r) => r.resolvedById).filter(Boolean)),
    ) as string[];
    const resolvers = resolverIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: resolverIds } },
          select: USER_BRIEF,
        })
      : [];
    const resolverById = new Map(resolvers.map((u) => [u.id, u]));
    return reports.map((r) => ({
      ...r,
      sameTargetCount: r.targetUserId ? (byTarget.get(r.targetUserId) ?? 1) : 1,
      resolvedBy: r.resolvedById
        ? (resolverById.get(r.resolvedById) ?? null)
        : null,
    }));
  }

  private async resolve(
    report: { id: string; messageId: string | null },
    userId: string,
    dto: ResolveReportDto,
  ) {
    if (dto.deleteMessage && report.messageId) {
      const deleted = await this.messages
        .deleteMessage(report.messageId, userId)
        .catch(() => null);
      if (deleted) {
        await this.chatGateway.emitToMessageAudience(
          deleted,
          'message_deleted',
          { messageId: deleted.id, conversationId: deleted.conversationId },
        );
      }
    }
    const closing = dto.status !== 'OPEN';
    return this.prisma.report.update({
      where: { id: report.id },
      data: {
        status: dto.status,
        resolution: closing
          ? dto.resolution?.trim().slice(0, 300) || null
          : null,
        resolvedById: closing ? userId : null,
        resolvedAt: closing ? new Date() : null,
      },
    });
  }
}
