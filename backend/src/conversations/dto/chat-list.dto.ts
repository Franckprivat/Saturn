import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export class CreateChatListDto {
  @IsString()
  @Length(1, 40)
  name: string;

  /** Discussions à mettre tout de suite dans la liste. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  conversationIds?: string[];
}

export class RenameChatListDto {
  @IsString()
  @Length(1, 40)
  name: string;
}
