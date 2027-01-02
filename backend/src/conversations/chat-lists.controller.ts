import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { getSessionUser } from '../auth/get-session-user';
import { ChatListsService } from './chat-lists.service';
import { CreateChatListDto, RenameChatListDto } from './dto/chat-list.dto';

/** Routes /chat-lists : listes personnelles de discussions (Travail, Famille…). */
@Controller('chat-lists')
export class ChatListsController {
  constructor(private readonly lists: ChatListsService) {}

  @Get()
  async list(@Req() req: Request) {
    const user = await getSessionUser(req);
    return this.lists.list(user.id);
  }

  @Post()
  async create(@Req() req: Request, @Body() body: CreateChatListDto) {
    const user = await getSessionUser(req);
    return this.lists.create(user.id, body.name, body.conversationIds);
  }

  @Patch(':id')
  async rename(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() { name }: RenameChatListDto,
  ) {
    const user = await getSessionUser(req);
    return this.lists.rename(user.id, id, name);
  }

  @Delete(':id')
  async remove(@Req() req: Request, @Param('id') id: string) {
    const user = await getSessionUser(req);
    return this.lists.remove(user.id, id);
  }

  @Put(':id/conversations/:conversationId')
  async add(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('conversationId') conversationId: string,
  ) {
    const user = await getSessionUser(req);
    return this.lists.addConversation(user.id, id, conversationId);
  }

  @Delete(':id/conversations/:conversationId')
  async removeConversation(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('conversationId') conversationId: string,
  ) {
    const user = await getSessionUser(req);
    return this.lists.removeConversation(user.id, id, conversationId);
  }
}
