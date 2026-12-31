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
} from '@nestjs/common';
import { InvitationsService } from './invitations.service';
import { getSessionUser } from '../auth/get-session-user';
import {
  BanMemberDto,
  CreateInviteLinkDto,
  InviteMembersDto,
  JoinCommunityDto,
  UpdateInviteLinkDto,
  UpdateInviteSettingsDto,
} from './dto/community.dto';
import type { Request } from 'express';

/**
 * Routes « côté utilisateur » du système d'invitations.
 * Préfixe distinct de /communities pour ne pas entrer en collision
 * avec la route générique GET /communities/:id.
 */
@Controller('community-invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  /** Invitations en attente reçues par l'utilisateur connecté. */
  @Get('me')
  async myInvites(@Req() req: Request) {
    const user = await getSessionUser(req);
    return this.invitations.myInvites(user.id);
  }

  /** Demandes d'adhésion à traiter, toutes communautés confondues. */
  @Get('join-requests')
  async joinRequestsToReview(@Req() req: Request) {
    const user = await getSessionUser(req);
    return this.invitations.joinRequestsToReview(user.id);
  }

  @Post(':inviteId/accept')
  async accept(@Req() req: Request, @Param('inviteId') inviteId: string) {
    const user = await getSessionUser(req);
    return this.invitations.respondToInvite(inviteId, user.id, true);
  }

  @Post(':inviteId/decline')
  async decline(@Req() req: Request, @Param('inviteId') inviteId: string) {
    const user = await getSessionUser(req);
    return this.invitations.respondToInvite(inviteId, user.id, false);
  }

  /** Aperçu d'un lien d'invitation (page de jonction, saisie de code). */
  @Get('link/:token')
  async linkPreview(@Req() req: Request, @Param('token') token: string) {
    const user = await getSessionUser(req);
    return this.invitations.getLinkPreview(token, user.id);
  }

  /** Rejoindre (ou demander à rejoindre) via un lien / code. */
  @Post('link/:token/join')
  async joinViaLink(
    @Req() req: Request,
    @Param('token') token: string,
    @Body() { message }: JoinCommunityDto,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.joinViaToken(token, user.id, message);
  }
}

/** Routes « côté administration », scindées par communauté. */
@Controller('communities/:id')
export class CommunityAdminController {
  constructor(private readonly invitations: InvitationsService) {}

  // ── Invitations directes ──
  @Post('invitations')
  async invite(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: InviteMembersDto,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.inviteMembers(
      id,
      user.id,
      body.userIds ?? [],
      body.message,
    );
  }

  @Get('invitations')
  async listInvites(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.invitations.listInvites(id, user.id);
  }

  @Delete('invitations/:inviteId')
  async cancelInvite(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('inviteId') inviteId: string,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.cancelInvite(id, user.id, inviteId);
  }

  // ── Liens d'invitation ──
  @Post('invite-links')
  async createLink(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: CreateInviteLinkDto,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.createInviteLink(id, user.id, body);
  }

  @Get('invite-links')
  async listLinks(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.invitations.listInviteLinks(id, user.id);
  }

  @Patch('invite-links/:linkId')
  async updateLink(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('linkId') linkId: string,
    @Body() { action }: UpdateInviteLinkDto,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.updateInviteLink(id, user.id, linkId, action);
  }

  @Delete('invite-links/:linkId')
  async deleteLink(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('linkId') linkId: string,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.deleteInviteLink(id, user.id, linkId);
  }

  // ── Demandes d'adhésion ──
  @Get('join-requests')
  async listRequests(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.invitations.listJoinRequests(id, user.id);
  }

  @Post('join-requests/:requestId/approve')
  async approveRequest(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('requestId') requestId: string,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.respondToJoinRequest(id, user.id, requestId, true);
  }

  @Post('join-requests/:requestId/reject')
  async rejectRequest(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('requestId') requestId: string,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.respondToJoinRequest(id, user.id, requestId, false);
  }

  // ── Bans ──
  @Get('bans')
  async listBans(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.invitations.listBans(id, user.id);
  }

  @Post('bans')
  async ban(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: BanMemberDto,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.banMember(id, user.id, body.userId, body.reason);
  }

  @Delete('bans/:userId')
  async unban(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('userId') userId: string,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.unbanMember(id, user.id, userId);
  }

  // ── Journal & réglages ──
  @Get('audit-log')
  async auditLog(
    @Req() req: Request,
    @Param('id') id: string,
    @Query('limit') limit?: string,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.getAuditLog(
      id,
      user.id,
      limit ? parseInt(limit, 10) : 100,
    );
  }

  @Get('invite-settings')
  async getSettings(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.invitations.getSettings(id, user.id);
  }

  @Patch('invite-settings')
  async updateSettings(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: UpdateInviteSettingsDto,
  ) {
    const user = await getSessionUser(req);
    return this.invitations.updateSettings(id, user.id, body);
  }
}
