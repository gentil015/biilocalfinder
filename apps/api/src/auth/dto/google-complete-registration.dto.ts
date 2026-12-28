import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsIn, IsOptional, IsString, Matches } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ACCEPTED_TERMS_VERSIONS, CURRENT_TERMS_VERSION } from '../../legal/terms.constants';
import { REGISTERABLE_ROLES, type RegisterableRole } from './register.dto';

export class GoogleCompleteRegistrationDto {
  @ApiProperty({ description: 'Short-lived onboarding token returned by POST /auth/google when a new Google user must choose a role' })
  @IsString()
  onboardingToken: string;

  @ApiProperty({ enum: REGISTERABLE_ROLES })
  @IsIn(REGISTERABLE_ROLES)
  role: RegisterableRole;

  @ApiProperty({ enum: [true], description: 'Explicit acceptance of the current Terms and Conditions' })
  @Equals(true)
  termsAccepted: true;

  @ApiProperty({ example: CURRENT_TERMS_VERSION })
  @IsString()
  @IsIn(ACCEPTED_TERMS_VERSIONS)
  termsVersion: string;

  @ApiPropertyOptional({ example: 'RW', description: 'Optional country code; defaults to RW server-side.' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z]{2}$/)
  countryCode?: string;
}
