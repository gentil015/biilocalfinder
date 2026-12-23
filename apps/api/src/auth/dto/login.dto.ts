import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';

export class LoginDto {
  // Must mirror RegisterDto.email's normalisation, otherwise an address
  // registered in one casing becomes unloggable in another (login does an
  // exact `findUnique({ email })`).
  @Transform(({ value }) => (typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : undefined))
  @ApiProperty({ required: false })
  @IsOptional()
  @ValidateIf((dto) => !dto.phone)
  @IsEmail()
  email?: string;

  @Transform(({ value }) => (typeof value === 'string' && value.trim() ? value.trim() : undefined))
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'RW', description: 'Country used to normalize a phone number' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z]{2}$/)
  countryCode?: string;

  // Generous on purpose (older accounts may predate the sign-up limit); it only
  // stops oversized input reaching bcrypt.
  @ApiProperty()
  @IsString()
  @MaxLength(1024)
  password: string;
}
