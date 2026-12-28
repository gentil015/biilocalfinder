import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Equals, IsIn, IsOptional, IsString, Matches } from 'class-validator';
import { Transform } from 'class-transformer';
import { ACCEPTED_TERMS_VERSIONS, CURRENT_TERMS_VERSION } from '../../legal/terms.constants';
import { REGISTERABLE_ROLES, type RegisterableRole } from './register.dto';

export class GoogleAuthDto {
  @ApiProperty({ description: 'Google ID token from Google Sign-In / Google Identity Services' })
  @IsString()
  idToken: string;

  @ApiPropertyOptional({ enum: REGISTERABLE_ROLES, description: 'Required only when creating a new account' })
  @IsOptional()
  @IsIn(REGISTERABLE_ROLES)
  role?: RegisterableRole;

  @ApiPropertyOptional({ enum: [true], description: 'Required only when creating a new account' })
  @IsOptional()
  @Equals(true)
  termsAccepted?: true;

  @ApiPropertyOptional({ example: CURRENT_TERMS_VERSION, description: 'Required only when creating a new account' })
  @IsOptional()
  @IsString()
  @IsIn(ACCEPTED_TERMS_VERSIONS)
  termsVersion?: string;

  @ApiPropertyOptional({ example: 'RW', description: 'Optional country code for new account; defaults to RW server-side.' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z]{2}$/)
  countryCode?: string;
}
