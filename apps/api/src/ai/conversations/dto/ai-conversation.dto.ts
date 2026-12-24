import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { AI_LANGUAGES } from '../../safety/ai-safety.service';

export class CreateAiConversationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ enum: AI_LANGUAGES })
  @IsOptional()
  @IsIn(AI_LANGUAGES)
  language?: string;
}

export class UpdateAiConversationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ enum: AI_LANGUAGES })
  @IsOptional()
  @IsIn(AI_LANGUAGES)
  language?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  archived?: boolean;
}

export class ListAiConversationsDto {
  @ApiPropertyOptional({ default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 30;
}

export class AiMessageFeedbackDto {
  @IsInt()
  @Min(1)
  @Max(2)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  reason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

export class AiMessageIdDto {
  @IsUUID()
  messageId!: string;
}
