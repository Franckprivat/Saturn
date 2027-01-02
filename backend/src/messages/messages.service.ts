import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { deleteStoredFile, storedFileName } from '../upload/storage';

const SENDER_SELECT = {
  id: true,
  nickname: true,
  image: true,
  avatarColor: true,
} as const;

const MESSAGE_INCLUDE = {
  sender: { select: SENDER_SELECT },
  replyTo: {
    include: { sender: { select: SENDER_SELECT } },
  },
  reactions: {
    include: { user: { select: { id: true, nickname: true } } },
    orderBy: { createdAt: 'asc' as const },
  },
  readBy: {
    select: { userId: true, readAt: true },
  },
  deliveredTo: {
    select: { userId: true, deliveredAt: true },
  },
  pollVotes: {
    select: { userId: true, optionId: true },
  },
};

/** Messages éphémères : ceux dont la date d'expiration est passée sont cachés. */
export function notExpired() {
  return { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] };
}

/** Durées proposées pour les messages éphémères (24 h, 7 jours, 90 jours). */
export const DISAPPEARING_CHOICES = [86_400, 604_800, 7_776_000] as const;

export const POLL_LIMITS = {
  question: 200,
  option: 100,
  minOptions: 2,
  maxOptions: 12,
};

export interface PollData {
  question: string;
  options: { id: string; text: string }[];
  multiple: boolean;
}

/** Valide et normalise un sondage envoyé par un client. */
export function normalizePoll(input: {
  question?: unknown;
  options?: unknown;
  multiple?: unknown;
}): PollData {
  const question =
    typeof input?.question === 'string' ? input.question.trim() : '';
  if (!question) throw new BadRequestException('Pose une question');
  if (question.length > POLL_LIMITS.question)
    throw new BadRequestException(
      `Question trop longue (${POLL_LIMITS.question} caractères max)`,
    );
  const raw = Array.isArray(input?.options) ? input.options : [];
  const seen = new Set<string>();
  const texts: string[] = [];
  for (const o of raw) {
    const t = typeof o === 'string' ? o.trim() : '';
    if (!t) continue;
    if (t.length > POLL_LIMITS.option)
      throw new BadRequestException(
        `Option trop longue (${POLL_LIMITS.option} caractères max)`,
      );
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    texts.push(t);
  }
  if (texts.length < POLL_LIMITS.minOptions)
    throw new BadRequestException('Il faut au moins deux options différentes');
  if (texts.length > POLL_LIMITS.maxOptions)
    throw new BadRequestException(
      `${POLL_LIMITS.maxOptions} options au maximum`,
    );
  return {
    question,
    options: texts.map((text, i) => ({ id: `o${i + 1}`, text })),
    multiple: input?.multiple === true,
  };
}

/**
 * Filtre Prisma des messages visibles par `userId` : les chuchotements ne sont
 * visibles que par leur auteur et leurs destinataires.
 */
/** Messages postérieurs à l'effacement de la discussion (rien si jamais effacée). */
export function afterClear(clearedAt?: Date | null) {
  return clearedAt ? { createdAt: { gt: clearedAt } } : {};
}

export function visibleTo(userId: string) {
  return {
    OR: [
      { isWhisper: false },
      { senderId: userId },
      { whisperTo: { has: userId } },
    ],
  };
}

/** True si `userId` fait partie de l'audience du message. */
export function canSeeMessage(
  msg: { isWhisper: boolean; senderId: string; whisperTo: string[] },
  userId: string,
) {
  return (
    !msg.isWhisper || msg.senderId === userId || msg.whisperTo.includes(userId)
  );
}

export const MAX_MESSAGE_LENGTH = 4000;

function normalizeContent(content: unknown): string {
  const text = typeof content === 'string' ? content.trim() : '';
  if (text.length > MAX_MESSAGE_LENGTH) {
    throw new BadRequestException(
      `Message trop long (${MAX_MESSAGE_LENGTH} caractères max)`,
    );
  }
  return text;
}

/**
 * Une pièce jointe doit venir de notre propre stockage (route /upload) :
 * sinon n'importe quelle URL externe (pixel de traçage…) s'afficherait dans le chat.
 */
function validateAttachment(file: {
  fileUrl: string;
  fileName: string;
  fileType: string;
}) {
  const url = typeof file.fileUrl === 'string' ? file.fileUrl.trim() : '';
  const r2 = process.env.R2_PUBLIC_URL?.replace(/\/+$/, '');
  const ownUpload =
    /^\/uploads\/[\w.-]+$/.test(url) ||
    (!!r2 &&
      url.startsWith(`${r2}/uploads/`) &&
      /^[\w.-]+$/.test(url.slice(r2.length + 9)));
  if (!ownUpload) throw new BadRequestException('Pièce jointe invalide');
  const fileType =
    typeof file.fileType === 'string' ? file.fileType.trim().slice(0, 100) : '';
  if (!/^[\w.+-]+\/[\w.+-]+$/.test(fileType))
    throw new BadRequestException('Type de fichier invalide');
  const fileName =
    (typeof file.fileName === 'string' ? file.fileName : 'fichier').slice(
      0,
      255,
    ) || 'fichier';
  return { fileUrl: url, fileName, fileType };
}

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Lève une erreur si `userId` n'a pas accès ; renvoie le type de conversation. */
  private async ensureParticipant(userId: string, conversationId: string) {
    // Salon de communauté : l'accès dépend de l'appartenance à la communauté
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { type: true, communityId: true },
    });
    if (conv?.type === 'CHANNEL' && conv.communityId) {
      const member = await this.prisma.communityMember.count({
        where: { communityId: conv.communityId, userId },
      });
      if (!member)
        throw new ForbiddenException(
          'Vous ne faites pas partie de cette communauté',
        );
      return conv.type;
    }
    // DM / groupe : vérification classique des participants
    const count = await this.prisma.conversationParticipant.count({
      where: { userId, conversationId },
    });
    if (!count)
      throw new ForbiddenException(
        'You are not a participant of this conversation',
      );
    return conv?.type;
  }

  /**
   * Salon de communauté : un membre en sourdine ne peut plus écrire, et seuls
   * les modérateurs (et +) écrivent dans un salon d'annonces.
   */
  private async ensureCanPost(userId: string, conversationId: string) {
    const channel = await this.prisma.channel.findUnique({
      where: { conversationId },
      select: { communityId: true, announcement: true },
    });
    if (!channel) return;
    const member = await this.prisma.communityMember.findUnique({
      where: {
        communityId_userId: { communityId: channel.communityId, userId },
      },
      select: { role: true, mutedUntil: true },
    });
    if (!member) return; // ensureParticipant a déjà refusé
    if (member.mutedUntil && member.mutedUntil > new Date()) {
      throw new ForbiddenException(
        "L'équipe t'a rendu muet dans cette communauté pour le moment",
      );
    }
    if (channel.announcement && member.role === 'MEMBER') {
      throw new ForbiddenException(
        "Seule l'équipe de la communauté peut écrire dans ce salon d'annonces",
      );
    }
  }

  /** Vérifie que tous les `userIds` ont accès à la conversation. */
  private async ensureAllCanAccess(conversationId: string, userIds: string[]) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { type: true, communityId: true },
    });
    const count =
      conv?.type === 'CHANNEL' && conv.communityId
        ? await this.prisma.communityMember.count({
            where: { communityId: conv.communityId, userId: { in: userIds } },
          })
        : await this.prisma.conversationParticipant.count({
            where: { conversationId, userId: { in: userIds } },
          });
    if (count !== userIds.length) {
      throw new BadRequestException('Destinataire de chuchotement invalide');
    }
  }

  /** Message visible par `userId` (participant + audience du chuchotement). */
  async getVisibleMessage(messageId: string, userId: string) {
    const msg = await this.prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!msg) throw new NotFoundException('Message not found');
    await this.ensureParticipant(userId, msg.conversationId);
    if (!canSeeMessage(msg, userId))
      throw new NotFoundException('Message not found');
    return msg;
  }

  async getMessagesForConversation(
    conversationId: string,
    userId: string,
    cursor?: string,
    limit = 50,
  ) {
    await this.ensureParticipant(userId, conversationId);
    const clearedAt = await this.clearedAt(userId, conversationId);
    const take = Math.min(
      Math.max(Number.isFinite(limit) ? limit : 50, 1),
      100,
    );
    const messages = await this.prisma.message.findMany({
      where: {
        conversationId,
        ...visibleTo(userId),
        AND: [notExpired(), afterClear(clearedAt)],
      },
      orderBy: { createdAt: 'desc' },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: MESSAGE_INCLUDE,
    });
    const hasMore = messages.length > take;
    const items = hasMore ? messages.slice(0, take) : messages;
    return {
      messages: items.reverse(),
      nextCursor: hasMore ? items[0].id : null,
      hasMore,
    };
  }

  /** Date à laquelle `userId` a effacé la discussion (null si jamais). */
  private async clearedAt(userId: string, conversationId: string) {
    const s = await this.prisma.conversationSetting.findUnique({
      where: { userId_conversationId: { userId, conversationId } },
      select: { clearedAt: true },
    });
    return s?.clearedAt ?? null;
  }

  async searchMessages(conversationId: string, userId: string, query: string) {
    await this.ensureParticipant(userId, conversationId);
    const clearedAt = await this.clearedAt(userId, conversationId);
    return this.prisma.message.findMany({
      where: {
        conversationId,
        deletedAt: null,
        type: 'MESSAGE',
        content: { contains: query, mode: 'insensitive' },
        ...visibleTo(userId),
        AND: [notExpired(), afterClear(clearedAt)],
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: MESSAGE_INCLUDE,
    });
  }

  /** Dans un DM, on ne peut plus écrire si l'un des deux a bloqué l'autre. */
  private async ensureNotBlocked(userId: string, conversationId: string) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { type: true, participants: { select: { userId: true } } },
    });
    if (conv?.type !== 'DM') return;
    const other = conv.participants.find((p) => p.userId !== userId);
    if (!other) return;
    const blocked = await this.prisma.friendship.count({
      where: {
        status: 'BLOCKED',
        OR: [
          { requesterId: userId, addresseeId: other.userId },
          { requesterId: other.userId, addresseeId: userId },
        ],
      },
    });
    if (blocked)
      throw new ForbiddenException(
        'Vous ne pouvez pas envoyer de message à cet utilisateur',
      );
  }

  async createMessage(
    userId: string,
    conversationId: string,
    content: string,
    file?: { fileUrl: string; fileName: string; fileType: string },
    whisperTo?: string[],
    replyToId?: string,
    clientId?: string,
  ) {
    await this.ensureParticipant(userId, conversationId);
    await this.ensureNotBlocked(userId, conversationId);
    await this.ensureCanPost(userId, conversationId);

    content = normalizeContent(content);
    if (file) file = validateAttachment(file);
    if (!content && !file) throw new BadRequestException('Message vide');

    // Une réponse doit cibler un message de la même conversation
    // Destinataires d'un chuchotement : uniquement des participants, sans doublon
    const recipients = Array.isArray(whisperTo)
      ? Array.from(
          new Set(
            whisperTo.filter((id) => typeof id === 'string' && id !== userId),
          ),
        ).slice(0, 50)
      : [];
    if (recipients.length) {
      await this.ensureAllCanAccess(conversationId, recipients);
    }
    const isWhisper = recipients.length > 0;

    // Une réponse doit cibler un message de la même conversation, visible par l'auteur
    if (replyToId) {
      const target = await this.prisma.message.findUnique({
        where: { id: replyToId },
        select: {
          conversationId: true,
          isWhisper: true,
          senderId: true,
          whisperTo: true,
        },
      });
      if (
        !target ||
        target.conversationId !== conversationId ||
        !canSeeMessage(target, userId)
      ) {
        throw new NotFoundException(
          'Message cité introuvable dans cette conversation',
        );
      }
      // Citer un chuchotement en public le révélerait à toute la conversation
      if (target.isWhisper && !isWhisper) {
        throw new ForbiddenException('Réponds à un chuchotement en chuchotant');
      }
    }

    return this.prisma.message.create({
      data: {
        senderId: userId,
        conversationId,
        content,
        ...file,
        isWhisper,
        whisperTo: recipients,
        replyToId: replyToId ?? null,
        type: 'MESSAGE',
        expiresAt: await this.expiryFor(conversationId),
        clientId: clientId ?? null,
      },
      include: MESSAGE_INCLUDE,
    });
  }

  /** Message déjà créé par cet envoi (même clé tirée par l'appli), s'il existe. */
  findByClientId(senderId: string, clientId: string) {
    return this.prisma.message.findUnique({
      where: { senderId_clientId: { senderId, clientId } },
      include: MESSAGE_INCLUDE,
    });
  }

  /** Date d'effacement d'un nouveau message si la discussion est éphémère. */
  private async expiryFor(conversationId: string): Promise<Date | null> {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { disappearingSeconds: true },
    });
    return conv?.disappearingSeconds
      ? new Date(Date.now() + conv.disappearingSeconds * 1000)
      : null;
  }

  // ── Sondages ──────────────────────────────────────────────────────────────

  async createPoll(
    userId: string,
    conversationId: string,
    input: { question?: unknown; options?: unknown; multiple?: unknown },
  ) {
    await this.ensureParticipant(userId, conversationId);
    await this.ensureNotBlocked(userId, conversationId);
    await this.ensureCanPost(userId, conversationId);
    const poll = normalizePoll(input);
    return this.prisma.message.create({
      data: {
        senderId: userId,
        conversationId,
        // La question sert d'aperçu (liste, notifications, recherche)
        content: poll.question,
        type: 'POLL',
        metadata: { poll: { ...poll } },
        expiresAt: await this.expiryFor(conversationId),
      },
      include: MESSAGE_INCLUDE,
    });
  }

  /**
   * Vote : remplace les choix de `userId` par `optionIds` (liste vide = retirer
   * son vote). Un seul choix sauf si le sondage accepte plusieurs réponses.
   */
  async votePoll(messageId: string, userId: string, optionIds: unknown) {
    const msg = await this.getVisibleMessage(messageId, userId);
    if (msg.type !== 'POLL' || msg.deletedAt)
      throw new BadRequestException("Ce message n'est pas un sondage");
    const poll = (msg.metadata as { poll?: PollData } | null)?.poll;
    if (!poll) throw new BadRequestException('Sondage invalide');
    const valid = new Set(poll.options.map((o) => o.id));
    const chosen = Array.from(
      new Set(
        (Array.isArray(optionIds) ? optionIds : []).filter(
          (id): id is string => typeof id === 'string' && valid.has(id),
        ),
      ),
    );
    if (!poll.multiple && chosen.length > 1)
      throw new BadRequestException('Une seule réponse possible');
    await this.prisma.$transaction([
      this.prisma.pollVote.deleteMany({ where: { messageId, userId } }),
      this.prisma.pollVote.createMany({
        data: chosen.map((optionId) => ({ messageId, userId, optionId })),
      }),
    ]);
    const votes = await this.prisma.pollVote.findMany({
      where: { messageId },
      select: { userId: true, optionId: true },
      orderBy: { createdAt: 'asc' },
    });
    return { message: msg, votes };
  }

  // ── Messages éphémères ────────────────────────────────────────────────────

  /** Efface les messages expirés ; renvoie leurs ids par conversation. */
  async purgeExpired(): Promise<Map<string, string[]>> {
    const expired = await this.prisma.message.findMany({
      where: { expiresAt: { lte: new Date() } },
      select: { id: true, conversationId: true, fileUrl: true },
      take: 500,
    });
    const byConv = new Map<string, string[]>();
    if (!expired.length) return byConv;
    await this.prisma.message.deleteMany({
      where: { id: { in: expired.map((m) => m.id) } },
    });
    // Message éphémère : sa pièce jointe disparaît avec lui
    await this.releaseFiles(expired.map((m) => m.fileUrl));
    for (const m of expired) {
      byConv.set(m.conversationId, [
        ...(byConv.get(m.conversationId) ?? []),
        m.id,
      ]);
    }
    return byConv;
  }

  // ── Messages programmés ───────────────────────────────────────────────────

  private static readonly MAX_SCHEDULED_PER_CONV = 20;

  async scheduleMessage(
    userId: string,
    conversationId: string,
    input: { content?: unknown; sendAt?: unknown; replyToId?: unknown },
  ) {
    await this.ensureParticipant(userId, conversationId);
    const content = normalizeContent(input?.content);
    if (!content) throw new BadRequestException('Message vide');
    const sendAt = new Date(
      typeof input?.sendAt === 'string' ? input.sendAt : NaN,
    );
    if (Number.isNaN(sendAt.getTime()))
      throw new BadRequestException("Date d'envoi invalide");
    if (sendAt.getTime() < Date.now() + 30_000)
      throw new BadRequestException("Choisis une heure d'envoi dans le futur");
    if (sendAt.getTime() > Date.now() + 365 * 24 * 3600 * 1000)
      throw new BadRequestException("Au plus un an à l'avance");
    const count = await this.prisma.scheduledMessage.count({
      where: { conversationId, senderId: userId },
    });
    if (count >= MessagesService.MAX_SCHEDULED_PER_CONV)
      throw new BadRequestException(
        `${MessagesService.MAX_SCHEDULED_PER_CONV} messages programmés au maximum par discussion`,
      );
    return this.prisma.scheduledMessage.create({
      data: {
        senderId: userId,
        conversationId,
        content,
        sendAt,
        replyToId:
          typeof input?.replyToId === 'string' ? input.replyToId : null,
      },
    });
  }

  async listScheduled(userId: string, conversationId: string) {
    await this.ensureParticipant(userId, conversationId);
    return this.prisma.scheduledMessage.findMany({
      where: { conversationId, senderId: userId },
      orderBy: { sendAt: 'asc' },
    });
  }

  async cancelScheduled(userId: string, id: string) {
    const { count } = await this.prisma.scheduledMessage.deleteMany({
      where: { id, senderId: userId },
    });
    if (!count) throw new NotFoundException('Message programmé introuvable');
    return { ok: true };
  }

  /**
   * Messages programmés arrivés à échéance. Chacun est « réservé » en le
   * supprimant : avec plusieurs serveurs, un seul l'envoie.
   */
  async takeDueScheduled() {
    const due = await this.prisma.scheduledMessage.findMany({
      where: { sendAt: { lte: new Date() } },
      orderBy: { sendAt: 'asc' },
      take: 100,
    });
    const taken: typeof due = [];
    for (const d of due) {
      const { count } = await this.prisma.scheduledMessage.deleteMany({
        where: { id: d.id },
      });
      if (count) taken.push(d);
    }
    return taken;
  }

  async editMessage(messageId: string, userId: string, content: string) {
    const msg = await this.prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!msg) throw new NotFoundException('Message not found');
    if (msg.senderId !== userId)
      throw new ForbiddenException('Cannot edit this message');
    if (msg.deletedAt)
      throw new ForbiddenException('Cannot edit a deleted message');
    if (msg.type !== 'MESSAGE')
      throw new ForbiddenException('Cannot edit this message');
    await this.ensureParticipant(userId, msg.conversationId);
    const text = normalizeContent(content);
    if (!text && !msg.fileUrl) throw new BadRequestException('Message vide');
    return this.prisma.message.update({
      where: { id: messageId },
      data: { content: text, editedAt: new Date() },
      include: MESSAGE_INCLUDE,
    });
  }

  async createSystemMessage(
    senderId: string,
    conversationId: string,
    content: string,
  ) {
    return this.prisma.message.create({
      data: { senderId, conversationId, content, type: 'SYSTEM' },
      include: MESSAGE_INCLUDE,
    });
  }

  async createCommunityInviteMessage(
    senderId: string,
    conversationId: string,
    meta: {
      communityId: string;
      communityName: string;
      communityImage?: string | null;
      token?: string | null;
    },
  ) {
    return this.prisma.message.create({
      data: {
        senderId,
        conversationId,
        content: `Invitation à rejoindre ${meta.communityName}`,
        type: 'INVITE',
        metadata: meta,
      },
      include: MESSAGE_INCLUDE,
    });
  }

  /** Carte de contact : `senderId` partage son propre profil dans une discussion. */
  async createProfileCardMessage(
    senderId: string,
    conversationId: string,
    meta: {
      userId: string;
      nickname: string;
      image?: string | null;
      avatarColor?: string | null;
      bio?: string | null;
      token: string;
    },
  ) {
    await this.ensureParticipant(senderId, conversationId);
    await this.ensureNotBlocked(senderId, conversationId);
    return this.prisma.message.create({
      data: {
        senderId,
        conversationId,
        content: `Profil de ${meta.nickname}`,
        type: 'PROFILE',
        metadata: { kind: 'profile', ...meta },
      },
      include: MESSAGE_INCLUDE,
    });
  }

  /** Fenêtre pendant laquelle on peut supprimer son propre message pour tous. */
  private static readonly DELETE_FOR_ALL_WINDOW_MS = 24 * 60 * 60 * 1000;

  async deleteMessage(messageId: string, userId: string) {
    const msg = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { conversation: { include: { participants: true } } },
    });
    if (!msg) throw new NotFoundException('Message not found');

    let isAdmin = msg.conversation.participants.some(
      (p) => p.userId === userId && p.role === 'ADMIN',
    );
    // Salon de communauté : les modérateurs (et +) modèrent les messages
    if (
      !isAdmin &&
      msg.conversation.type === 'CHANNEL' &&
      msg.conversation.communityId
    ) {
      const member = await this.prisma.communityMember.findUnique({
        where: {
          communityId_userId: {
            communityId: msg.conversation.communityId,
            userId,
          },
        },
        select: { role: true },
      });
      isAdmin = !!member && member.role !== 'MEMBER';
    }
    if (msg.senderId !== userId && !isAdmin) {
      throw new ForbiddenException('Cannot delete this message');
    }
    // Ses propres messages : suppression pour tous limitée dans le temps
    // (au-delà, l'option « supprimer pour moi » côté client reste disponible).
    // Les admins de groupe conservent la modération sans limite.
    if (msg.senderId === userId && !isAdmin) {
      const age = Date.now() - new Date(msg.createdAt).getTime();
      if (age > MessagesService.DELETE_FOR_ALL_WINDOW_MS) {
        throw new ForbiddenException(
          'Ce message est trop ancien pour être supprimé pour tout le monde',
        );
      }
    }

    const deleted = await this.prisma.message.update({
      where: { id: messageId },
      data: {
        deletedAt: new Date(),
        content: '',
        fileUrl: null,
        fileName: null,
        fileType: null,
      },
      include: MESSAGE_INCLUDE,
    });
    // Supprimé pour tous : le fichier ne doit plus rester joignable par son lien
    await this.releaseFiles([msg.fileUrl]);
    return deleted;
  }

  /**
   * Efface du stockage les fichiers qui ne servent plus à rien : plus aucun
   * message (un transfert réutilise le même fichier), photo de profil, de groupe
   * ou de communauté, fond de discussion ni signalement ne les cite.
   */
  async releaseFiles(urls: (string | null | undefined)[]) {
    const candidates = Array.from(
      new Set(urls.filter((u): u is string => !!storedFileName(u))),
    );
    for (const url of candidates) {
      try {
        const [messages, users, conversations, communities, themes, reports] =
          await Promise.all([
            this.prisma.message.count({ where: { fileUrl: url } }),
            this.prisma.user.count({ where: { image: url } }),
            this.prisma.conversation.count({ where: { image: url } }),
            this.prisma.community.count({ where: { image: url } }),
            this.prisma.conversationSetting.count({
              where: { themeWallpaper: url },
            }),
            this.prisma.report.count({
              where: { snapshot: { path: ['fileUrl'], equals: url } },
            }),
          ]);
        if (
          messages + users + conversations + communities + themes + reports ===
          0
        )
          await deleteStoredFile(url);
      } catch {
        // Le ménage ne doit jamais faire échouer la suppression du message
      }
    }
  }

  /** Marque comme « distribués » les messages arrivés sur l'appareil de `userId`. */
  async markAsDelivered(conversationId: string, userId: string) {
    const type = await this.ensureParticipant(userId, conversationId);
    // Salons de communauté : pas d'accusés par message (une ligne par message et
    // par membre ne tient pas à 500 membres, et l'interface ne les affiche pas).
    if (type === 'CHANNEL') return { count: 0 };
    const messages = await this.prisma.message.findMany({
      where: {
        conversationId,
        senderId: { not: userId },
        deliveredTo: { none: { userId } },
      },
      select: { id: true },
    });
    if (!messages.length) return { count: 0 };
    await this.prisma.deliveryReceipt.createMany({
      data: messages.map((m) => ({ messageId: m.id, userId })),
      skipDuplicates: true,
    });
    return { count: messages.length };
  }

  async markAsRead(conversationId: string, userId: string) {
    const type = await this.ensureParticipant(userId, conversationId);
    if (type === 'CHANNEL') return { count: 0 };
    // Uniquement les messages pas encore lus (évite de réécrire tous les reçus)
    const messages = await this.prisma.message.findMany({
      where: {
        conversationId,
        senderId: { not: userId },
        readBy: { none: { userId } },
      },
      select: { id: true },
    });
    if (!messages.length) return { count: 0 };
    const data = messages.map((m) => ({
      messageId: m.id,
      userId,
    }));
    await this.prisma.readReceipt.createMany({ data, skipDuplicates: true });
    return { count: data.length };
  }

  async getPinnedMessages(conversationId: string, userId: string) {
    await this.ensureParticipant(userId, conversationId);
    return this.prisma.pinnedMessage.findMany({
      where: { conversationId, message: visibleTo(userId) },
      include: { message: { include: MESSAGE_INCLUDE } },
      orderBy: { pinnedAt: 'desc' },
    });
  }

  async pinMessage(conversationId: string, messageId: string, userId: string) {
    await this.ensureParticipant(userId, conversationId);
    const msg = await this.getVisibleMessage(messageId, userId);
    if (msg.conversationId !== conversationId)
      throw new NotFoundException('Message not found');
    // Épingler un chuchotement l'afficherait dans le bandeau de tout le monde
    if (msg.isWhisper)
      throw new ForbiddenException('Un chuchotement ne peut pas être épinglé');
    return this.prisma.pinnedMessage.upsert({
      where: { conversationId_messageId: { conversationId, messageId } },
      create: { conversationId, messageId, pinnedBy: userId },
      update: { pinnedBy: userId, pinnedAt: new Date() },
      include: { message: { include: MESSAGE_INCLUDE } },
    });
  }

  async unpinMessage(
    conversationId: string,
    messageId: string,
    userId: string,
  ) {
    await this.ensureParticipant(userId, conversationId);
    await this.prisma.pinnedMessage.deleteMany({
      where: { conversationId, messageId },
    });
    return { ok: true };
  }

  async toggleReaction(messageId: string, userId: string, emoji: string) {
    if (typeof emoji !== 'string' || !emoji.trim() || emoji.length > 16) {
      throw new BadRequestException('Emoji invalide');
    }
    const msg = await this.getVisibleMessage(messageId, userId);

    const existing = await this.prisma.messageReaction.findUnique({
      where: { messageId_userId: { messageId, userId } },
    });

    if (existing) {
      if (existing.emoji === emoji) {
        await this.prisma.messageReaction.delete({
          where: { messageId_userId: { messageId, userId } },
        });
      } else {
        await this.prisma.messageReaction.update({
          where: { messageId_userId: { messageId, userId } },
          data: { emoji },
        });
      }
    } else {
      await this.prisma.messageReaction.create({
        data: { messageId, userId, emoji },
      });
    }

    const reactions = await this.prisma.messageReaction.findMany({
      where: { messageId },
      include: { user: { select: { id: true, nickname: true } } },
      orderBy: { createdAt: 'asc' },
    });

    return {
      messageId,
      conversationId: msg.conversationId,
      reactions,
      message: msg,
    };
  }

  /** Nombre maximal de discussions vers lesquelles transférer en une fois. */
  static readonly MAX_FORWARD_TARGETS = 5;

  /**
   * Transfère un message vers d'autres discussions : le texte et la pièce jointe
   * sont recopiés (le fichier déjà stocké est réutilisé) et le message est
   * marqué « transféré » dans `metadata.forwarded`.
   */
  async forwardMessage(
    userId: string,
    messageId: string,
    conversationIds: unknown,
  ) {
    const targets = Array.isArray(conversationIds)
      ? Array.from(
          new Set(
            conversationIds.filter(
              (id): id is string => typeof id === 'string' && !!id,
            ),
          ),
        )
      : [];
    if (!targets.length)
      throw new BadRequestException('Choisis au moins une discussion');
    if (targets.length > MessagesService.MAX_FORWARD_TARGETS)
      throw new BadRequestException(
        `${MessagesService.MAX_FORWARD_TARGETS} discussions au maximum`,
      );

    const source = await this.getVisibleMessage(messageId, userId);
    if (source.deletedAt)
      throw new BadRequestException('Ce message a été supprimé');
    // Un chuchotement transféré sortirait de son audience
    if (source.isWhisper)
      throw new ForbiddenException(
        'Un chuchotement ne peut pas être transféré',
      );
    if (source.type === 'SYSTEM')
      throw new BadRequestException('Ce message ne peut pas être transféré');

    // Toutes les vérifications avant d'écrire : pas de transfert à moitié fait
    for (const conversationId of targets) {
      await this.ensureParticipant(userId, conversationId);
      await this.ensureNotBlocked(userId, conversationId);
    }

    const baseMeta =
      source.metadata &&
      typeof source.metadata === 'object' &&
      !Array.isArray(source.metadata)
        ? source.metadata
        : {};
    const created: Awaited<ReturnType<typeof this.createMessage>>[] = [];
    for (const conversationId of targets) {
      created.push(
        await this.prisma.message.create({
          data: {
            senderId: userId,
            conversationId,
            content: source.content,
            fileUrl: source.fileUrl,
            fileName: source.fileName,
            fileType: source.fileType,
            type: source.type,
            metadata: { ...baseMeta, forwarded: true },
          },
          include: MESSAGE_INCLUDE,
        }),
      );
    }
    return created;
  }

  /** Marque un message comme important (étoile), pour `userId` seulement. */
  async starMessage(messageId: string, userId: string) {
    const msg = await this.getVisibleMessage(messageId, userId);
    if (msg.deletedAt)
      throw new BadRequestException('Ce message a été supprimé');
    await this.prisma.starredMessage.upsert({
      where: { userId_messageId: { userId, messageId } },
      create: { userId, messageId },
      update: {},
    });
    return { messageId, starred: true };
  }

  async unstarMessage(messageId: string, userId: string) {
    await this.prisma.starredMessage.deleteMany({
      where: { userId, messageId },
    });
    return { messageId, starred: false };
  }

  /**
   * Messages importants de `userId`, les plus récents d'abord. Avec
   * `conversationId`, seulement ceux de cette discussion. Les messages devenus
   * invisibles (supprimés, discussion quittée) sont écartés.
   */
  async getStarredMessages(userId: string, conversationId?: string) {
    if (conversationId) await this.ensureParticipant(userId, conversationId);
    const rows = await this.prisma.starredMessage.findMany({
      where: {
        userId,
        message: {
          deletedAt: null,
          ...visibleTo(userId),
          ...(conversationId
            ? { conversationId }
            : {
                conversation: {
                  OR: [
                    { participants: { some: { userId } } },
                    { community: { members: { some: { userId } } } },
                  ],
                },
              }),
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { message: { include: MESSAGE_INCLUDE } },
    });
    return rows.map((r) => ({ starredAt: r.createdAt, message: r.message }));
  }
}
