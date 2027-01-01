import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class SendProfileDto {
  /** Discussions où envoyer sa carte de contact (20 au plus d'un coup). */
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  conversationIds: string[];

  /** Partager la carte d'un ami plutôt que la sienne (« Partager le contact »). */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  userId?: string;
}
