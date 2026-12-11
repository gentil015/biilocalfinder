import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class GoogleConnectDto {
  @ApiProperty({ description: 'Google ID token from Google Sign-In / Google Identity Services' })
  @IsString()
  @MinLength(1)
  idToken: string;
}
