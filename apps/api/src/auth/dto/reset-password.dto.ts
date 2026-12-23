import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class ResetPasswordDto {
  // The account the code was sent to. Must mirror RequestPasswordResetDto's
  // normalisation: the lookup is an exact match.
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'The 6-digit code from the reset email' })
  @IsString()
  @MaxLength(100)
  token: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword: string;
}
