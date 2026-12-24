import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Max, Min } from 'class-validator';

export class ListMessagesDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 50;

  @ApiPropertyOptional({ description: 'Return messages created before this timestamp.' })
  @IsOptional()
  @IsDateString()
  before?: string;
}

export class ConversationUpdatesDto {
  @ApiPropertyOptional({ description: 'Cursor from the previous call. Leave out to load the latest messages.' })
  @IsOptional()
  @IsDateString()
  since?: string;
}
