import { ApiProperty } from '@nestjs/swagger';
import { ProviderType } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';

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
  description?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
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
  maxPortfolioImages?: number;

  @ApiProperty({ required: false, description: 'Max videos across the whole portfolio' })
  @IsOptional()
  @IsInt()
  @Min(0)
  maxPortfolioVideos?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  maxServices?: number;
}
