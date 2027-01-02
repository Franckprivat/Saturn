import { Module } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { MessagesController } from './messages.controller';
import { AiController } from './ai.controller';
import { StarredController } from './starred.controller';

/** Module des messages : envoi, édition, réactions, sondages, favoris, messages programmés et éphémères. */
@Module({
  providers: [MessagesService],
  controllers: [MessagesController, AiController, StarredController],
  exports: [MessagesService],
})
export class MessagesModule {}
