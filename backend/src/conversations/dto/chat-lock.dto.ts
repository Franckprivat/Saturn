import { IsOptional, IsString, Matches } from 'class-validator';

const CODE = /^\d{4,8}$/;
const CODE_MESSAGE = 'Le code secret compte 4 à 8 chiffres';

export class ChatLockCodeDto {
  @IsString()
  @Matches(CODE, { message: CODE_MESSAGE })
  code: string;
}

export class SetChatLockCodeDto extends ChatLockCodeDto {
  /** Exigé pour changer un code existant. */
  @IsOptional()
  @IsString()
  currentCode?: string;
}
