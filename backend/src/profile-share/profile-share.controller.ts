import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../auth/public.decorator';
import { getSessionUser, resolveSession } from '../auth/get-session-user';
import { ChatGateway } from '../chat/chat.gateway';
import { FriendsService } from '../friends/friends.service';
import { ProfileShareService } from './profile-share.service';
import { SendProfileDto } from './dto/send-profile.dto';

function briefName(
  u: { nickname?: string | null; email?: string | null } | null,
) {
  return u?.nickname?.trim() || u?.email?.split('@')[0] || "Quelqu'un";
}

/** Routes /profile-share : lien et QR code de profil, carte de contact. */
@Controller('profile-share')
export class ProfileShareController {
  constructor(
    private readonly share: ProfileShareService,
    private readonly friends: FriendsService,
    private readonly chatGateway: ChatGateway,
  ) {}

  /** Lien stable du profil (créé au premier appel). */
  @Get('me')
  async myLink(@Req() req: Request) {
    const user = await getSessionUser(req);
    return this.share.getLink(user.id);
  }

  /** Nouveau lien : l'ancien et les QR codes déjà affichés ne marchent plus. */
  @Post('me/reset')
  @Throttle({ global: { ttl: 60_000, limit: 10 } })
  async reset(@Req() req: Request) {
    const user = await getSessionUser(req);
    return this.share.resetLink(user.id);
  }

  /** Nouveau QR code, valable quelques minutes. */
  @Post('qr')
  @Throttle({ global: { ttl: 60_000, limit: 30 } })
  async qr(@Req() req: Request) {
    const user = await getSessionUser(req);
    return this.share.createQr(user.id);
  }

  /** Carte de contact envoyée dans des discussions. */
  @Post('send')
  @Throttle({ global: { ttl: 60_000, limit: 10 } })
  async send(
    @Req() req: Request,
    @Body() { conversationIds, userId }: SendProfileDto,
  ) {
    const user = await getSessionUser(req);
    const messages = await this.share.sendCard(
      user.id,
      conversationIds,
      userId,
    );
    for (const msg of messages) {
      await this.chatGateway.emitToMessageAudience(msg, 'new_message', msg);
    }
    return { sent: messages.length };
  }

  /** Aperçu public : photo, pseudo, bio. Connecté : en plus l'id et le lien d'amitié. */
  @Public()
  @Get(':token')
  @Throttle({ global: { ttl: 60_000, limit: 30 } })
  async preview(@Req() req: Request, @Param('token') token: string) {
    const viewer = await resolveSession(req).catch(() => null);
    return this.share.resolve(token, viewer?.id);
  }

  /** « Ajouter en ami » depuis le lien ou le QR code. */
  @Post(':token/add')
  @Throttle({ global: { ttl: 60_000, limit: 20 } })
  async add(@Req() req: Request, @Param('token') token: string) {
    const user = await getSessionUser(req);
    const { ownerId, status } = await this.share.addFriend(token, user.id);

    const server = this.chatGateway.server;
    if (status === 'PENDING') {
      const me = await this.friends.getUserBrief(user.id);
      server.to(`user:${ownerId}`).emit('friend_request', { from: me });
      void this.chatGateway.notify([ownerId], {
        type: 'friend_request',
        title: "Nouvelle demande d'ami",
        body: `${briefName(me)} vous a ajouté depuis votre QR code`,
        href: '/friends',
        image: me?.image,
      });
    } else if (status === 'ACCEPTED') {
      server.to(`user:${ownerId}`).emit('friend_request_update', {});
      server.to(`user:${user.id}`).emit('friend_request_update', {});
    }
    return { status, userId: ownerId };
  }
}
