import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { MessagesService } from './messages.service';
import { getSessionUser } from '../auth/get-session-user';

/** Messages importants (étoile) : propres à chaque utilisateur. */
@Controller('starred')
export class StarredController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get()
  async list(
    @Req() req: Request,
    @Query('conversationId') conversationId?: string,
  ) {
    const user = await getSessionUser(req);
    return this.messagesService.getStarredMessages(
      user.id,
      conversationId || undefined,
    );
  }

  @Post(':messageId')
  async star(@Req() req: Request, @Param('messageId') messageId: string) {
    const user = await getSessionUser(req);
    return this.messagesService.starMessage(messageId, user.id);
  }

  @Delete(':messageId')
  async unstar(@Req() req: Request, @Param('messageId') messageId: string) {
    const user = await getSessionUser(req);
    return this.messagesService.unstarMessage(messageId, user.id);
  }
}
