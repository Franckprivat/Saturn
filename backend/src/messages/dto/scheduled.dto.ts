import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

/** POST /conversations/:id/messages/scheduled : message à envoyer plus tard. */
export class ScheduleMessageDto {
  @IsString()
  @MaxLength(4000)
  content: string;

  @IsDateString()
  sendAt: string;

  @IsOptional()
  @IsString()
  replyToId?: string;
}
