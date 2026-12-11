import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsObject, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class UpdateEngagementCampaignDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 90 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(90)
  frequencyDays?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 23 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(23)
  scheduleHour?: number;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  titleTemplate?: Record<string, string>;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  bodyTemplate?: Record<string, string>;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  targetingRules?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;
}