import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength, Matches, ValidateIf } from 'class-validator';

const normalisePhone = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'string') return value;
  return value.trim() || null;
};

export class UpdateMeDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(normalisePhone)
  @IsString()
  @MaxLength(32)
  phone?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  avatarUrl?: string;

  @ApiPropertyOptional({ description: 'Optional ISO-4217 display currency preference (e.g. RWF, USD). Null/empty clears preference.' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === null || value === undefined) return null;
    if (typeof value !== 'string') return value;
    const v = value.trim().toUpperCase();
    return v || null;
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @Matches(/^[A-Z]{3}$/, { message: 'displayCurrency must be a 3-letter ISO currency code' })
  displayCurrency?: string | null;
}
