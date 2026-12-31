import { Type } from 'class-transformer';
import {
  IsString,
  MaxLength,
  ValidateBy,
  ValidateNested,
  ValidationOptions,
} from 'class-validator';
import { isAllowedPushEndpoint } from '../push-endpoint';

/** Adresse d'abonnement sur un service de push connu (pas d'adresse interne). */
function IsPushEndpoint(options?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'isPushEndpoint',
      validator: {
        validate: (value) => isAllowedPushEndpoint(value),
        defaultMessage: () =>
          "L'adresse d'abonnement doit être celle d'un service de push",
      },
    },
    options,
  );
}

class PushKeysDto {
  @IsString()
  @MaxLength(200)
  p256dh: string;

  @IsString()
  @MaxLength(100)
  auth: string;
}

export class PushSubscribeDto {
  @IsPushEndpoint()
  @MaxLength(1000)
  endpoint: string;

  @ValidateNested()
  @Type(() => PushKeysDto)
  keys: PushKeysDto;
}

export class PushUnsubscribeDto {
  @IsString()
  @MaxLength(1000)
  endpoint: string;
}
