import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export const REPORT_TARGETS = [
  'USER',
  'GROUP',
  'COMMUNITY',
  'MESSAGE',
] as const;
export const REPORT_REASONS = [
  'SPAM',
  'HARASSMENT',
  'HATE',
  'VIOLENCE',
  'SEXUAL',
  'SCAM',
  'IMPERSONATION',
  'OTHER',
] as const;
export type ReportTargetType = (typeof REPORT_TARGETS)[number];
export type ReportReasonType = (typeof REPORT_REASONS)[number];

export class CreateReportDto {
  @IsIn(REPORT_TARGETS)
  targetType: ReportTargetType;

  @IsIn(REPORT_REASONS)
  reason: ReportReasonType;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  details?: string;

  /** Utilisateur signalé (USER). */
  @IsOptional()
  @IsString()
  userId?: string;

  /** Groupe signalé (GROUP). */
  @IsOptional()
  @IsString()
  conversationId?: string;

  /** Message signalé (MESSAGE). */
  @IsOptional()
  @IsString()
  messageId?: string;

  /** Communauté signalée (COMMUNITY), ou contexte d'un membre signalé (USER). */
  @IsOptional()
  @IsString()
  communityId?: string;
}

export class ResolveReportDto {
  @IsIn(['RESOLVED', 'DISMISSED', 'OPEN'])
  status: 'RESOLVED' | 'DISMISSED' | 'OPEN';

  @IsOptional()
  @IsString()
  @MaxLength(300)
  resolution?: string;

  /** MESSAGE : supprimer le message signalé en clôturant. */
  @IsOptional()
  @IsBoolean()
  deleteMessage?: boolean;
}
