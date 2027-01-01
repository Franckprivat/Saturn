import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Nombre maximum de listes personnelles par utilisateur. */
export const MAX_CHAT_LISTS = 20;

const LIST_SELECT = {
  id: true,
  name: true,
  createdAt: true,
  items: { select: { conversationId: true }, orderBy: { addedAt: 'asc' } },
} as const;

type ListRow = {
  id: string;
  name: string;
  createdAt: Date;
  items: { conversationId: string }[];
};

function toDto({ items, ...list }: ListRow) {
  return { ...list, conversationIds: items.map((i) => i.conversationId) };
}

function cleanName(name: string) {
  const trimmed = (name ?? '').trim().replace(/\s+/g, ' ');
  if (!trimmed || trimmed.length > 40)
    throw new BadRequestException('Nom de liste invalide (1 à 40 caractères)');
  return trimmed;
}

/**
 * Listes personnelles de discussions (« Famille », « Travail »…). Chacune
 * devient un filtre en haut de la liste des discussions. Visibles par leur
 * propriétaire seulement.
 */
@Injectable()
export class ChatListsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string) {
    const rows = await this.prisma.chatList.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: LIST_SELECT,
    });
    return rows.map(toDto);
  }

  /** Ne garde que les discussions dont l'utilisateur est membre. */
  private async ownConversations(userId: string, ids: string[] = []) {
    const unique = Array.from(new Set(ids.filter(Boolean)));
    if (!unique.length) return [];
    const rows = await this.prisma.conversationParticipant.findMany({
      where: { userId, conversationId: { in: unique } },
      select: { conversationId: true },
    });
    const allowed = new Set(rows.map((r) => r.conversationId));
    return unique.filter((id) => allowed.has(id));
  }

  private async ownList(userId: string, listId: string) {
    const list = await this.prisma.chatList.findUnique({
      where: { id: listId },
      select: { userId: true },
    });
    if (!list || list.userId !== userId)
      throw new NotFoundException('Liste introuvable');
  }

  async create(userId: string, name: string, conversationIds?: string[]) {
    const count = await this.prisma.chatList.count({ where: { userId } });
    if (count >= MAX_CHAT_LISTS)
      throw new BadRequestException(
        `Tu peux créer ${MAX_CHAT_LISTS} listes au maximum`,
      );
    const clean = cleanName(name);
    const duplicate = await this.prisma.chatList.count({
      where: { userId, name: { equals: clean, mode: 'insensitive' } },
    });
    if (duplicate)
      throw new BadRequestException('Tu as déjà une liste de ce nom');
    const ids = await this.ownConversations(userId, conversationIds);
    const row = await this.prisma.chatList.create({
      data: {
        userId,
        name: clean,
        items: { create: ids.map((conversationId) => ({ conversationId })) },
      },
      select: LIST_SELECT,
    });
    return toDto(row);
  }

  async rename(userId: string, listId: string, name: string) {
    await this.ownList(userId, listId);
    const row = await this.prisma.chatList.update({
      where: { id: listId },
      data: { name: cleanName(name) },
      select: LIST_SELECT,
    });
    return toDto(row);
  }

  async remove(userId: string, listId: string) {
    await this.ownList(userId, listId);
    await this.prisma.chatList.delete({ where: { id: listId } });
    return { ok: true };
  }

  async addConversation(
    userId: string,
    listId: string,
    conversationId: string,
  ) {
    await this.ownList(userId, listId);
    const [ok] = await this.ownConversations(userId, [conversationId]);
    if (!ok) throw new ForbiddenException('Not a participant');
    await this.prisma.chatListItem.upsert({
      where: { listId_conversationId: { listId, conversationId } },
      create: { listId, conversationId },
      update: {},
    });
    return this.one(listId);
  }

  async removeConversation(
    userId: string,
    listId: string,
    conversationId: string,
  ) {
    await this.ownList(userId, listId);
    await this.prisma.chatListItem.deleteMany({
      where: { listId, conversationId },
    });
    return this.one(listId);
  }

  private async one(listId: string) {
    const row = await this.prisma.chatList.findUniqueOrThrow({
      where: { id: listId },
      select: LIST_SELECT,
    });
    return toDto(row);
  }
}
