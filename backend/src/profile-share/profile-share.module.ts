import { Module } from '@nestjs/common';
import { ChatModule } from '../chat/chat.module';
import { FriendsModule } from '../friends/friends.module';
import { MessagesModule } from '../messages/messages.module';
import { ProfileShareController } from './profile-share.controller';
import { ProfileShareService } from './profile-share.service';

/** Module du partage de profil (lien, QR code, carte de contact). */
@Module({
  imports: [ChatModule, FriendsModule, MessagesModule],
  providers: [ProfileShareService],
  controllers: [ProfileShareController],
})
export class ProfileShareModule {}
