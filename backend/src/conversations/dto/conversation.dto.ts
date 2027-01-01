import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** GET /conversations?limit=50&before=<lastMessageAt ISO> */
export class ListConversationsQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @IsOptional()
  @IsDateString()
  before?: string;
}

export class CreateGroupDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  memberIds: string[];
}

export class CreateDmDto {
  @IsString()
  @IsNotEmpty()
  userId: string;
}

export class UpdateGroupDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  image?: string | null;
}

export class AddMembersDto {
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  memberIds: string[];
}

export class SetGroupRoleDto {
  @IsIn(['ADMIN', 'MEMBER'])
  role: 'ADMIN' | 'MEMBER';
}

/** PATCH /conversations/:id/settings : réglages personnels (façon WhatsApp). */
export class UpdateConversationSettingsDto {
  @IsOptional()
  @IsBoolean()
  pinned?: boolean;

  /** off = réactiver, sinon durée de la sourdine */
  @IsOptional()
  @IsIn(['off', '8h', '1w', 'always'])
  mute?: 'off' | '8h' | '1w' | 'always';

  @IsOptional()
  @IsBoolean()
  archived?: boolean;

  @IsOptional()
  @IsBoolean()
  favorite?: boolean;

  /** Verrouiller (le code secret doit exister) ou déverrouiller (avec `lockCode`). */
  @IsOptional()
  @IsBoolean()
  locked?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  lockCode?: string;

  /** Thème de la discussion : fond d'écran (null = thème par défaut). */
  @IsOptional()
  @IsString()
  @MaxLength(2100)
  themeWallpaper?: string | null;

  /** Thème de la discussion : couleur des messages `#rrggbb|#rrggbb` (null = par défaut). */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  themeBubble?: string | null;
}

/** GET /conversations/:id/export?tz=-60 : décalage horaire de l'appareil. */
export class ExportConversationQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-840)
  @Max(840)
  tz?: number;
}

/** PATCH /conversations/:id/disappearing : 0 = désactivé. */
export class SetDisappearingDto {
  @Type(() => Number)
  @IsIn([0, 86_400, 604_800, 7_776_000])
  seconds: number;
}
