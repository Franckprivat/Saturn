import { Throttle } from '@nestjs/throttler';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ConversationsService } from './conversations.service';
import { ChatGateway } from '../chat/chat.gateway';
import { getSessionUser } from '../auth/get-session-user';
import {
  AddMembersDto,
  CreateDmDto,
  CreateGroupDto,
  ExportConversationQuery,
  ListConversationsQuery,
  SetDisappearingDto,
  SetGroupRoleDto,
  UpdateConversationSettingsDto,
  UpdateGroupDto,
} from './dto/conversation.dto';
import type { Request, Response } from 'express';

function displayName(
  user: { nickname?: string | null; email?: string | null } | null | undefined,
  fallback = 'Inconnu',
) {
  if (!user) return fallback;
  return user.nickname?.trim() || user.email?.split('@')[0] || fallback;
}

function disappearingLabel(seconds: number) {
  if (seconds === 86_400) return '24 heures';
  if (seconds === 604_800) return '7 jours';
  if (seconds === 7_776_000) return '90 jours';
  return `${Math.round(seconds / 3600)} heures`;
}

/** Routes /conversations : discussions privées et groupes (création, membres, réglages, export). */
@Controller('conversations')
export class ConversationsController {
  constructor(
    private readonly conversationsService: ConversationsService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Get()
  async getMyConversations(
    @Req() req: Request,
    @Query() { limit, before }: ListConversationsQuery,
  ) {
    const user = await getSessionUser(req);
    return this.conversationsService.getUserConversations(user.id, {
      limit,
      before: before ? new Date(before) : undefined,
    });
  }

  /** Épingler, mettre en sourdine, archiver (réglages visibles par soi seul). */
  @Patch(':id/settings')
  async updateSettings(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: UpdateConversationSettingsDto,
  ) {
    const user = await getSessionUser(req);
    return this.conversationsService.updateSettings(id, user.id, body);
  }

  /** Messages éphémères : 24 h, 7 jours, 90 jours ou désactivés (0). */
  @Patch(':id/disappearing')
  async setDisappearing(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() { seconds }: SetDisappearingDto,
  ) {
    const user = await getSessionUser(req);
    const result = await this.conversationsService.setDisappearing(
      id,
      user.id,
      seconds,
    );
    if (result.changed) {
      this.chatGateway.emitConversationUpdate(id, {
        disappearingSeconds: result.seconds,
      });
      await this.chatGateway.emitSystemMessage(
        id,
        user.id,
        result.seconds
          ? `a activé les messages éphémères : les nouveaux messages disparaîtront après ${disappearingLabel(result.seconds)}`
          : 'a désactivé les messages éphémères',
      );
    }
    return { disappearingSeconds: result.seconds };
  }

  /** Groupes en commun avec un autre utilisateur (fiche contact). */
  @Get('common/:userId')
  async commonGroups(@Req() req: Request, @Param('userId') userId: string) {
    const user = await getSessionUser(req);
    return this.conversationsService.getCommonGroups(user.id, userId);
  }

  /** Efface la discussion pour soi seul (l'autre personne garde tout). */
  @Post(':id/clear')
  async clear(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.conversationsService.clearForMe(id, user.id);
  }

  /** Télécharge la discussion au format texte. */
  @Get(':id/export')
  @Throttle({ global: { ttl: 60_000, limit: 10 } })
  async export(
    @Req() req: Request,
    @Res() res: Response,
    @Param('id') id: string,
    @Query() { tz }: ExportConversationQuery,
  ) {
    const user = await getSessionUser(req);
    const { fileName, text } =
      await this.conversationsService.exportConversation(id, user.id, tz ?? 0);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(text);
  }

  @Get(':id')
  async getConversation(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.conversationsService.getConversationById(id, user.id);
  }

  @Post('group')
  async createGroup(
    @Req() req: Request,
    @Body() { name, memberIds }: CreateGroupDto,
  ) {
    const user = await getSessionUser(req);
    const conv = await this.conversationsService.createGroupConversation(
      user.id,
      name,
      memberIds,
    );
    await this.chatGateway.emitSystemMessage(
      conv.id,
      user.id,
      `a créé le groupe « ${name} »`,
    );
    return conv;
  }

  @Post('dm')
  async createOrGetDm(@Req() req: Request, @Body() { userId }: CreateDmDto) {
    const user = await getSessionUser(req);
    return this.conversationsService.getOrCreateDmConversation(user.id, userId);
  }

  @Patch(':id')
  async updateGroup(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: UpdateGroupDto,
  ) {
    const user = await getSessionUser(req);
    const prev = await this.conversationsService.getConversationById(
      id,
      user.id,
    );
    const result = await this.conversationsService.updateGroup(
      id,
      user.id,
      body,
    );

    if (body.name && body.name !== prev.name) {
      await this.chatGateway.emitSystemMessage(
        id,
        user.id,
        `a renommé le groupe en « ${body.name} »`,
      );
    }
    if (
      body.description !== undefined &&
      body.description !== prev.description
    ) {
      await this.chatGateway.emitSystemMessage(
        id,
        user.id,
        `a mis à jour la description du groupe`,
      );
    }
    if (body.image !== undefined && body.image !== prev.image) {
      await this.chatGateway.emitSystemMessage(
        id,
        user.id,
        `a changé la photo du groupe`,
      );
    }
    return result;
  }

  @Post(':id/members')
  async addMembers(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() { memberIds }: AddMembersDto,
  ) {
    const user = await getSessionUser(req);
    const { conversation, addedIds } =
      await this.conversationsService.addMembers(id, user.id, memberIds);
    // Message système uniquement pour les membres réellement ajoutés
    for (const memberId of addedIds) {
      const added = conversation?.participants.find(
        (p) => p.user.id === memberId,
      );
      if (!added) continue;
      await this.chatGateway.emitSystemMessage(
        id,
        user.id,
        `a ajouté ${displayName(added.user)} au groupe`,
      );
    }
    return conversation;
  }

  @Patch(':id/members/:userId/role')
  async setRole(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('userId') targetUserId: string,
    @Body() { role }: SetGroupRoleDto,
  ) {
    const user = await getSessionUser(req);
    const result = await this.conversationsService.setMemberRole(
      id,
      user.id,
      targetUserId,
      role,
    );
    const conv = await this.conversationsService.getConversationById(
      id,
      user.id,
    );
    const target = conv.participants.find((p) => p.user.id === targetUserId);
    const nick = displayName(target?.user, targetUserId);
    const msg =
      role === 'ADMIN'
        ? `a promu ${nick} comme administrateur`
        : `a retiré le statut d'administrateur à ${nick}`;
    await this.chatGateway.emitSystemMessage(id, user.id, msg);
    return result;
  }

  @Post(':id/invite')
  async generateInvite(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.conversationsService.generateInviteLink(id, user.id);
  }

  @Post('join/:token')
  async joinByInvite(@Req() req: Request, @Param('token') token: string) {
    const user = await getSessionUser(req);
    return this.conversationsService.joinByInvite(token, user.id);
  }

  @Delete(':id/members/:userId')
  async removeMember(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('userId') targetUserId: string,
  ) {
    const user = await getSessionUser(req);
    const conv = await this.conversationsService.getConversationById(
      id,
      user.id,
    );
    const target = conv.participants.find((p) => p.user.id === targetUserId);
    const nick = displayName(target?.user, targetUserId);
    await this.conversationsService.removeMember(id, user.id, targetUserId);
    this.chatGateway.evictFromConversation(targetUserId, id);
    await this.chatGateway.emitSystemMessage(
      id,
      user.id,
      `a retiré ${nick} du groupe`,
    );
    return { ok: true };
  }

  @Post(':id/leave')
  async leaveGroup(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    await this.conversationsService.getConversationById(id, user.id);
    await this.conversationsService.leaveGroup(id, user.id);
    this.chatGateway.evictFromConversation(user.id, id);
    await this.chatGateway.emitSystemMessage(id, user.id, `a quitté le groupe`);
    return { ok: true };
  }

  @Delete(':id')
  async deleteGroup(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    const result = await this.conversationsService.deleteGroup(id, user.id);
    this.chatGateway.closeConversationRoom(id);
    return result;
  }
}
