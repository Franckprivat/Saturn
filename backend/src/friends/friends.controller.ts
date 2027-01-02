import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { FriendsService } from './friends.service';
import { FriendSuggestionsService } from './friend-suggestions.service';
import { ChatGateway } from '../chat/chat.gateway';
import { getSessionUser } from '../auth/get-session-user';
import type { Request } from 'express';
import { FriendRequestDto } from './dto/friend-request.dto';

function briefName(
  u: { nickname?: string | null; email?: string | null } | null,
) {
  return u?.nickname?.trim() || u?.email?.split('@')[0] || "Quelqu'un";
}

/** Délai avant le rappel « écris à ton nouvel ami » : entre 5 et 15 minutes. */
export function helloDelayMs(random = Math.random()) {
  return Math.round((5 + random * 10) * 60_000);
}

/** Routes /friends : recherche de personnes, demandes d'ami, blocage et suggestions. */
@Controller('friends')
export class FriendsController {
  constructor(
    private readonly friendsService: FriendsService,
    private readonly suggestionsService: FriendSuggestionsService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Get('search')
  @Throttle({ global: { ttl: 60_000, limit: 40 } })
  async searchUsers(@Req() req: Request, @Query('q') q: string) {
    const user = await getSessionUser(req);
    return this.friendsService.searchUsers(q ?? '', user.id);
  }

  /** Personnes que l'utilisateur connaît peut-être (amis en commun, groupes, communautés). */
  @Get('suggestions')
  async getSuggestions(@Req() req: Request) {
    const user = await getSessionUser(req);
    return this.suggestionsService.getSuggestions(user.id);
  }

  @Post('suggestions/:userId/dismiss')
  async dismissSuggestion(
    @Req() req: Request,
    @Param('userId') userId: string,
  ) {
    const user = await getSessionUser(req);
    return this.suggestionsService.dismiss(user.id, userId);
  }

  @Post('requests')
  async sendRequest(
    @Req() req: Request,
    @Body() { addresseeId }: FriendRequestDto,
  ) {
    const user = await getSessionUser(req);
    const result = await this.friendsService.sendFriendRequest(
      user.id,
      addresseeId,
    );

    // Notification temps réel au destinataire (badge Amis + cloche)
    const me = await this.friendsService.getUserBrief(user.id);
    const server = this.chatGateway.server;
    if (result.status === 'PENDING') {
      server.to(`user:${addresseeId}`).emit('friend_request', { from: me });
      void this.chatGateway.notify([addresseeId], {
        type: 'friend_request',
        title: "Nouvelle demande d'ami",
        body: `${briefName(me)} vous a ajouté`,
        href: '/friends',
        image: me?.image,
      });
    } else if (result.status === 'ACCEPTED') {
      // Demande croisée auto-acceptée : les deux côtés rafraîchissent leur badge
      server.to(`user:${addresseeId}`).emit('friend_request_update', {});
      server.to(`user:${user.id}`).emit('friend_request_update', {});
      this.scheduleHello(user.id, addresseeId);
    }
    return result;
  }

  @Get('requests')
  async getRequests(@Req() req: Request) {
    const user = await getSessionUser(req);
    return this.friendsService.getFriendRequests(user.id);
  }

  @Get()
  async getFriends(@Req() req: Request) {
    const user = await getSessionUser(req);
    return this.friendsService.getFriends(user.id);
  }

  @Post('requests/:id/accept')
  async acceptRequest(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    const result = await this.friendsService.respondToRequest(
      user.id,
      id,
      true,
    );

    // Prévenir le demandeur que sa demande est acceptée
    const requesterId = 'requesterId' in result ? result.requesterId : null;
    if (requesterId) {
      const me = await this.friendsService.getUserBrief(user.id);
      void this.chatGateway.notify([requesterId], {
        type: 'friend_accepted',
        title: 'Demande acceptée',
        body: `${briefName(me)} a accepté votre demande d'ami`,
        href: '/friends',
        image: me?.image,
      });
      this.chatGateway.server
        .to(`user:${requesterId}`)
        .emit('friend_request_update', {});
      this.scheduleHello(user.id, requesterId);
    }
    return result;
  }

  /**
   * Quelques minutes après un ajout, chacun des deux amis reçoit une
   * notification l'invitant à écrire à l'autre (site, appli et push).
   * Le minuteur vit en mémoire : un redémarrage du serveur l'annule.
   */
  private scheduleHello(a: string, b: string) {
    setTimeout(() => {
      void this.sendHello(a, b).catch(() => {});
    }, helloDelayMs()).unref();
  }

  async sendHello(a: string, b: string) {
    // Plus amis entre-temps (retiré, bloqué) : pas de rappel
    if (!(await this.friendsService.areFriends(a, b))) return;
    const [ua, ub] = await Promise.all([
      this.friendsService.getUserBrief(a),
      this.friendsService.getUserBrief(b),
    ]);
    for (const [me, other] of [
      [a, ub],
      [b, ua],
    ] as const) {
      if (!other) continue;
      void this.chatGateway.notify(
        [me],
        {
          type: 'friend_hello',
          title: `Écris à ${briefName(other)}`,
          body: 'Vous êtes amis depuis quelques minutes : envoie-lui un premier message.',
          href: `/chat/with/${other.id}`,
          image: other.image,
          userId: other.id,
        },
        { tag: `hello-${other.id}` },
      );
    }
  }

  @Delete(':userId')
  async removeFriend(@Req() req: Request, @Param('userId') userId: string) {
    const user = await getSessionUser(req);
    return this.friendsService.removeFriend(user.id, userId);
  }

  @Post('block/:userId')
  async blockUser(@Req() req: Request, @Param('userId') userId: string) {
    const user = await getSessionUser(req);
    return this.friendsService.blockUser(user.id, userId);
  }

  @Post('unblock/:userId')
  async unblockUser(@Req() req: Request, @Param('userId') userId: string) {
    const user = await getSessionUser(req);
    return this.friendsService.unblockUser(user.id, userId);
  }

  @Post('requests/:id/decline')
  async declineRequest(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.friendsService.respondToRequest(user.id, id, false);
  }
}
