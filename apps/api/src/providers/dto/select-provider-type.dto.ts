import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { ProviderType } from '@prisma/client';
import { PROVIDER_TYPE_MESSAGE, SELECTABLE_PROVIDER_TYPES } from '../provider-types';

export class SelectProviderTypeDto {
  @ApiProperty({ enum: SELECTABLE_PROVIDER_TYPES })
  @IsIn(SELECTABLE_PROVIDER_TYPES, { message: PROVIDER_TYPE_MESSAGE })
  providerType: ProviderType;
}
