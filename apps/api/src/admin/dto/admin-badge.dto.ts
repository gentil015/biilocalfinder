import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class SearchAdminBadgesQueryDto {
  @ApiPropertyOptional({ description: 'Search by user name, email, phone, or provider business name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  page?: string;
}

export class GrantAdminBadgeDto {
  @ApiProperty({ description: 'Internal reason for granting the badge. Never shown on the public profile.', maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string;
}

export class RevokeAdminBadgeDto {
  @ApiProperty({ description: 'Internal reason for revoking the badge. Never shown on the public profile.', maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string;
}
