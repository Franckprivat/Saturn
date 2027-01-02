import { Module } from '@nestjs/common';
import { ReportsService } from './reports.service';
import {
  CommunityReportsController,
  ReportsController,
} from './reports.controller';
import { MessagesModule } from '../messages/messages.module';
import { ChatModule } from '../chat/chat.module';
import { CommunitiesModule } from '../communities/communities.module';

/** Module des signalements et de la modération. */
@Module({
  imports: [MessagesModule, ChatModule, CommunitiesModule],
  providers: [ReportsService],
  controllers: [ReportsController, CommunityReportsController],
})
export class ReportsModule {}
