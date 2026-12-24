import { ApiProperty } from '@nestjs/swagger';
import { ProviderType } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';

/** Guards against a slipped finger adding zeros. */
const MAX_PRICE = 1_000_000;

/** For the limits, null means "no limit"; leaving a field out changes nothing. */
export class ManagePlanDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(ProviderType)
  workspaceType?: ProviderType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ required: false })
  @ValidateIf((_, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(MAX_PRICE)
  price?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @ApiProperty({ required: false, description: 'Max photos across the whole portfolio' })
  @IsOptional()
  @IsInt()
  @Min(0)
  maxPortfolioImages?: number | null;

  @ApiProperty({ required: false, description: 'Max videos across the whole portfolio' })
  @IsOptional()
  @IsInt()
  @Min(0)
  maxPortfolioVideos?: number | null;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  maxServices?: number | null;
}
