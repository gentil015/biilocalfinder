import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsEnum, IsIn, IsInt, IsObject, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { NotificationCategory, NotificationType, UserRole } from '@prisma/client';
import { NotificationChannel, NotificationPriority } from '../notification-categories';

export class AdminBroadcastDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  title: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  body: string;

  @ApiPropertyOptional({ enum: NotificationType })
  @IsOptional()
  @IsEnum(NotificationType)
  type?: NotificationType;

  @ApiPropertyOptional({ enum: NotificationCategory })
  @IsOptional()
  @IsEnum(NotificationCategory)
  category?: NotificationCategory;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  userIds?: string[];

  @ApiPropertyOptional({ enum: ['inApp', 'push', 'email', 'sms', 'whatsapp'], isArray: true })
  @IsOptional()
  @IsArray()
  @IsIn(['inApp', 'push', 'email', 'sms', 'whatsapp'], { each: true })
  channels?: NotificationChannel[];

  @ApiPropertyOptional({ enum: ['critical', 'high', 'normal', 'low'] })
  @IsOptional()
  @IsIn(['critical', 'high', 'normal', 'low'])
  priority?: NotificationPriority;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  dedupePrefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  sendAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  limit?: number;
}
