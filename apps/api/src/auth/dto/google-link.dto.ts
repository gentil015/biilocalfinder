import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class GoogleLinkDto {
  @ApiProperty({ description: 'Google ID token from Google Sign-In / Google Identity Services' })
  @IsString()
  idToken: string;

  @ApiProperty({ description: 'Current BII LocalFinder account password, used to confirm account ownership before linking Google' })
  @IsString()
  @MinLength(1)
  password: string;
}
