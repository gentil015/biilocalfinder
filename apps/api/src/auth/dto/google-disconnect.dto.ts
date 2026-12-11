import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class GoogleDisconnectDto {
  @ApiPropertyOptional({
    description:
      'Current BII LocalFinder account password. Required when the account has a password, so removing Google cannot lock the user out.',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  password?: string;
}
