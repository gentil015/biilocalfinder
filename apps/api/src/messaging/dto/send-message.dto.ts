import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const MAX_MESSAGE_ATTACHMENTS = 5;
export const MAX_LOCATION_LABEL = 200;
export const MESSAGE_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;

export class MessageAttachmentRefDto {
  @ApiProperty({ description: 'storageKey returned by POST /conversations/:id/attachments' })
  @IsString()
  @MaxLength(300)
  storageKey: string;

  @ApiPropertyOptional({ description: 'Name shown for a document.' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  fileName?: string;

  @ApiPropertyOptional({ description: 'Length of a voice note.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(3_600_000)
  durationMs?: number;
}

export class MessageLocationDto {
  @ApiProperty()
  @IsNumber()
  @IsLatitude()
  latitude: number;

  @ApiProperty()
  @IsNumber()
  @IsLongitude()
  longitude: number;

  @ApiPropertyOptional({ description: 'How to find it, e.g. "blue gate next to the school".' })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_LOCATION_LABEL)
  label?: string;
}

export class SendMessageDto {
  @ApiPropertyOptional({
    description: 'Message text. Optional when an attachment or a location is included.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  body?: string;

  @ApiPropertyOptional({ type: [MessageAttachmentRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_MESSAGE_ATTACHMENTS)
  @ValidateNested({ each: true })
  @Type(() => MessageAttachmentRefDto)
  attachments?: MessageAttachmentRefDto[];

  @ApiPropertyOptional({
    description: 'Id made up by the device. Repeating it returns the first message instead of sending twice.',
  })
  @IsOptional()
  @Matches(/^[A-Za-z0-9_-]{8,64}$/)
  clientMessageId?: string;

  @ApiPropertyOptional({ description: 'Message in this conversation being answered.' })
  @IsOptional()
  @IsUUID()
  replyToId?: string;

  @ApiPropertyOptional({ type: MessageLocationDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => MessageLocationDto)
  location?: MessageLocationDto;
}

export class EditMessageDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body: string;
}

export class ReactToMessageDto {
  @ApiPropertyOptional({ enum: MESSAGE_REACTIONS, description: 'Leave out to remove your reaction.' })
  @IsOptional()
  @IsIn(MESSAGE_REACTIONS as unknown as string[])
  emoji?: string;
}
