import { Module } from '@nestjs/common';
import { FriendsService } from './friends.service';
import { FriendSuggestionsService } from './friend-suggestions.service';
import { FriendsController } from './friends.controller';
import { ChatModule } from '../chat/chat.module';

/** Module des amis : demandes, blocages et suggestions. */
@Module({
  imports: [ChatModule],
  providers: [FriendsService, FriendSuggestionsService],
  controllers: [FriendsController],
  exports: [FriendsService],
})
export class FriendsModule {}
