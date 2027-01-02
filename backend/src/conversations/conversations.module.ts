import { Module } from '@nestjs/common';
import { ConversationsService } from './conversations.service';
import { ConversationsController } from './conversations.controller';
import { FriendsModule } from '../friends/friends.module';
import { ChatModule } from '../chat/chat.module';
import { ChatListsService } from './chat-lists.service';
import { ChatListsController } from './chat-lists.controller';
import { ChatLockController } from './chat-lock.controller';

/** Module des discussions : privées, groupes, listes et verrouillage par code. */
@Module({
  imports: [FriendsModule, ChatModule],
  providers: [ConversationsService, ChatListsService],
  controllers: [
    ConversationsController,
    ChatListsController,
    ChatLockController,
  ],
  exports: [ConversationsService],
})
export class ConversationsModule {}
