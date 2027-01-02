import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { CommunitiesService } from './communities.service';
import { InvitationsService } from './invitations.service';
import { getSessionUser } from '../auth/get-session-user';
import {
  CreateChannelDto,
  CreateCommunityDto,
  JoinCommunityDto,
  MuteMemberDto,
  NameDto,
  SetCommunityRoleDto,
  TargetUserDto,
  UpdateChannelDto,
  UpdateCommunityDto,
} from './dto/community.dto';
import type { Request } from 'express';

/** Routes /communities : création, réglages, catégories, salons et gestion des membres. */
@Controller('communities')
export class CommunitiesController {
  constructor(
    private readonly communitiesService: CommunitiesService,
    private readonly invitationsService: InvitationsService,
  ) {}

  @Get()
  async getMine(@Req() req: Request) {
    const user = await getSessionUser(req);
    return this.communitiesService.getMyCommunities(user.id);
  }

  @Post()
  async create(@Req() req: Request, @Body() body: CreateCommunityDto) {
    const user = await getSessionUser(req);
    return this.communitiesService.createCommunity(
      user.id,
      body.name,
      body.description,
      body.image,
    );
  }

  @Post('join/:token')
  async join(
    @Req() req: Request,
    @Param('token') token: string,
    @Body() { message }: JoinCommunityDto,
  ) {
    const user = await getSessionUser(req);
    // Pipeline unifié : bans, quotas, expiration et politique d'adhésion
    return this.invitationsService.joinViaToken(token, user.id, message);
  }

  @Get(':id')
  async detail(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.communitiesService.getCommunityDetail(id, user.id);
  }

  @Patch(':id')
  async update(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: UpdateCommunityDto,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.updateCommunity(id, user.id, body);
  }

  @Delete(':id')
  async remove(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.communitiesService.deleteCommunity(id, user.id);
  }

  @Post(':id/leave')
  async leave(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.communitiesService.leaveCommunity(id, user.id);
  }

  // Catégories
  @Post(':id/categories')
  async createCategory(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() { name }: NameDto,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.createCategory(id, user.id, name);
  }

  @Delete(':id/categories/:categoryId')
  async deleteCategory(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('categoryId') categoryId: string,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.deleteCategory(id, user.id, categoryId);
  }

  // Salons
  @Post(':id/channels')
  async createChannel(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: CreateChannelDto,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.createChannel(
      id,
      user.id,
      body.name,
      body.type || 'TEXT',
      body.categoryId,
      { announcement: body.announcement, topic: body.topic },
    );
  }

  /** Nom, sujet, mode annonces ou catégorie d'un salon. */
  @Patch(':id/channels/:channelId')
  async updateChannel(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('channelId') channelId: string,
    @Body() body: UpdateChannelDto,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.updateChannel(id, user.id, channelId, body);
  }

  @Delete(':id/channels/:channelId')
  async deleteChannel(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('channelId') channelId: string,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.deleteChannel(id, user.id, channelId);
  }

  @Post(':id/send-invite-dm')
  async sendInviteDm(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() { userId }: TargetUserDto,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.sendCommunityInviteDm(id, user.id, userId);
  }

  // Membres (l'ajout passe par le système d'invitations, voir InvitationsController)
  @Patch(':id/members/:userId/role')
  async setRole(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('userId') targetUserId: string,
    @Body() { role }: SetCommunityRoleDto,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.setMemberRole(
      id,
      user.id,
      targetUserId,
      role,
    );
  }

  @Delete(':id/members/:userId')
  async kick(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('userId') targetUserId: string,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.kickMember(id, user.id, targetUserId);
  }

  @Get(':id/members/:userId')
  async memberProfile(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('userId') targetUserId: string,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.getMemberProfile(id, user.id, targetUserId);
  }

  /** Sourdine temporaire (0 minute = la lever). */
  @Post(':id/members/:userId/mute')
  async mute(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('userId') targetUserId: string,
    @Body() { minutes }: MuteMemberDto,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.muteMember(
      id,
      user.id,
      targetUserId,
      minutes,
    );
  }

  @Post(':id/transfer')
  async transfer(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() { userId }: TargetUserDto,
  ) {
    const user = await getSessionUser(req);
    return this.communitiesService.transferOwnership(id, user.id, userId);
  }
}
