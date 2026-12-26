import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { ProviderType } from '@prisma/client';
import { PROVIDER_TYPE_MESSAGE, SELECTABLE_PROVIDER_TYPES } from '../../providers/provider-types';

export class CreateWorkspaceDto {
  @ApiProperty({ enum: SELECTABLE_PROVIDER_TYPES })
  @IsIn(SELECTABLE_PROVIDER_TYPES, { message: PROVIDER_TYPE_MESSAGE })
  type: ProviderType;

  @ApiProperty({ description: 'Public-facing name — becomes the provider profile\'s business name too' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name: string;
}
