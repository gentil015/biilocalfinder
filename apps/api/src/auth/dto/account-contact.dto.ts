import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';

/** The email or the phone number that a person signs in with. */
export class AccountContactDto {
  // Must mirror LoginDto and RegisterDto: the lookup is an exact match.
  @Transform(({ value }) => (typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : undefined))
  @ApiPropertyOptional()
  @ValidateIf((dto) => !dto.phone)
  @IsEmail()
  email?: string;

  @Transform(({ value }) => (typeof value === 'string' && value.trim() ? value.trim() : undefined))
  @ApiPropertyOptional({ example: '0788123456' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ example: 'RW', description: 'Country used to read a phone number without a country code' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z]{2}$/)
  countryCode?: string;
}
