import { Module } from '@nestjs/common';
import { ChatGateway } from './chat.gateway';
import { MessagesModule } from '../messages/messages.module';
import { PushModule } from '../push/push.module';

/** Module du temps réel (Socket.IO) : messages, présence, appels et salons vocaux. */
@Module({
  imports: [MessagesModule, PushModule],
  providers: [ChatGateway],
  exports: [ChatGateway],
})
export class ChatModule {}
