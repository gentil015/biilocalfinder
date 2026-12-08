import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsIn, IsString } from 'class-validator';
import { CURRENT_TERMS_VERSION } from '../../legal/terms.constants';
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
  @Equals(CURRENT_TERMS_VERSION)
  termsVersion: string;
}
